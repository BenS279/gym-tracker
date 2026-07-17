import { query } from "../db.js";
import { userNotificationsTableExists } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import {
  validateNotificationBody,
  validateNotificationTitle,
} from "../lib/input-security.js";
import { sendWebPushToUserFireAndForget } from "./web-push.js";

export interface UserNotificationRow {
  id: number;
  userId: string;
  type: string;
  title: string;
  body: string | null;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
}

function mapRow(row: {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  link_path: string | null;
  read_at: Date | null;
  created_at: Date;
}): UserNotificationRow {
  return {
    id: Number(row.id),
    userId: row.user_id,
    type: row.type,
    title: row.title,
    body: row.body,
    linkPath: row.link_path,
    readAt: row.read_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
  };
}

export async function createUserNotification(input: {
  userId: string;
  type: string;
  title: string;
  body?: string | null;
  linkPath?: string | null;
}): Promise<void> {
  if (!(await userNotificationsTableExists())) return;

  let title: string;
  let body: string | null;
  try {
    title = validateNotificationTitle(input.title);
    body = validateNotificationBody(input.body);
  } catch (e) {
    jsonError(400, e instanceof Error ? e.message : "Invalid notification content.");
  }

  await query(
    `INSERT INTO user_notifications (user_id, type, title, body, link_path)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      input.userId,
      input.type,
      title,
      body,
      input.linkPath?.trim() || null,
    ]
  );

  sendWebPushToUserFireAndForget(input.userId, {
    title,
    body: body ?? "",
    url: input.linkPath?.trim() || "/notifications",
    tag: input.type,
  });
}

export async function listUserNotifications(
  userId: string,
  limit = 30
): Promise<{ notifications: UserNotificationRow[]; unreadCount: number }> {
  if (!(await userNotificationsTableExists())) {
    return { notifications: [], unreadCount: 0 };
  }

  const capped = Math.min(100, Math.max(1, limit));
  const [listRes, countRes] = await Promise.all([
    query<{
      id: string;
      user_id: string;
      type: string;
      title: string;
      body: string | null;
      link_path: string | null;
      read_at: Date | null;
      created_at: Date;
    }>(
      `SELECT id, user_id, type, title, body, link_path, read_at, created_at
       FROM user_notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, capped]
    ),
    query<{ c: string }>(
      `SELECT COUNT(*)::text AS c
       FROM user_notifications
       WHERE user_id = $1 AND read_at IS NULL`,
      [userId]
    ),
  ]);

  return {
    notifications: listRes.rows.map(mapRow),
    unreadCount: Number(countRes.rows[0]?.c) || 0,
  };
}

export async function markNotificationsRead(
  userId: string,
  input: { ids?: number[]; all?: boolean }
): Promise<{ marked: number }> {
  if (!(await userNotificationsTableExists())) {
    jsonError(503, "Notifications are not set up yet. Run database migrations.");
  }

  if (input.all) {
    const res = await query<{ id: string }>(
      `UPDATE user_notifications
       SET read_at = NOW()
       WHERE user_id = $1 AND read_at IS NULL
       RETURNING id`,
      [userId]
    );
    return { marked: res.rows.length };
  }

  const ids = (input.ids ?? []).filter((id) => Number.isFinite(id) && id > 0);
  if (ids.length === 0) {
    jsonError(400, "Provide notification ids or all: true.");
  }

  const res = await query<{ id: string }>(
    `UPDATE user_notifications
     SET read_at = NOW()
     WHERE user_id = $1 AND id = ANY($2::bigint[]) AND read_at IS NULL
     RETURNING id`,
    [userId, ids]
  );
  return { marked: res.rows.length };
}

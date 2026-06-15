import { query } from "../db.js";
import { coachClientsTableExists, coachMessagesTableExists } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import { validateMessageBody } from "../lib/input-security.js";
import { sanitizeAvatarSrc } from "../lib/photo-validation.js";
import {
  assertCoachCanAccessClient,
  fetchMemberCoachingStatus,
} from "./coaching-access.js";
import { createUserNotification } from "./user-notifications.js";

export interface CoachConversationSummary {
  clientId: string;
  clientName: string;
  clientUsername: string;
  avatarDataUrl: string | null;
  preview: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface CoachMessageRow {
  id: number;
  coachId: string;
  clientId: string;
  senderId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  isMine: boolean;
  senderName: string;
  senderAvatarUrl: string | null;
}

function mapMessage(
  row: {
    id: string;
    coach_id: string;
    client_id: string;
    sender_id: string;
    body: string;
    read_at: Date | null;
    created_at: Date;
    sender_display_name: string | null;
    sender_username: string;
    sender_avatar_data_url: string | null;
  },
  viewerId: string
): CoachMessageRow {
  return {
    id: Number(row.id),
    coachId: row.coach_id,
    clientId: row.client_id,
    senderId: row.sender_id,
    body: row.body,
    readAt: row.read_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
    isMine: row.sender_id === viewerId,
    senderName: row.sender_display_name?.trim() || row.sender_username,
    senderAvatarUrl: sanitizeAvatarSrc(row.sender_avatar_data_url),
  };
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  const diffMs = Date.now() - then;
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export async function listCoachConversations(
  coachId: string,
  _isAdmin: boolean
): Promise<CoachConversationSummary[]> {
  if (!(await coachMessagesTableExists()) || !(await coachClientsTableExists())) {
    return [];
  }

  const res = await query<{
    client_id: string;
    display_name: string;
    username: string;
    avatar_data_url: string | null;
    preview: string | null;
    last_message_at: Date | null;
    unread_count: string;
  }>(
    `SELECT
       cc.client_id,
       u.display_name,
       u.username,
       u.avatar_data_url,
       lm.body AS preview,
       lm.created_at AS last_message_at,
       COALESCE(unread.c, '0') AS unread_count
     FROM coach_clients cc
     JOIN users u ON u.id = cc.client_id
     LEFT JOIN LATERAL (
       SELECT body, created_at
       FROM coach_messages m
       WHERE m.coach_id = cc.coach_id AND m.client_id = cc.client_id
       ORDER BY created_at DESC
       LIMIT 1
     ) lm ON TRUE
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::text AS c
       FROM coach_messages m
       WHERE m.coach_id = cc.coach_id
         AND m.client_id = cc.client_id
         AND m.sender_id = cc.client_id
         AND m.read_at IS NULL
     ) unread ON TRUE
     WHERE cc.status = 'active'
       AND cc.coach_id = $1
     ORDER BY (COALESCE(unread.c, '0')::int > 0) DESC, lm.created_at DESC NULLS LAST, u.display_name ASC`,
    [coachId]
  );

  return res.rows.map((row) => ({
    clientId: row.client_id,
    clientName: row.display_name?.trim() || row.username,
    clientUsername: row.username,
    avatarDataUrl: sanitizeAvatarSrc(row.avatar_data_url),
    preview: row.preview,
    lastMessageAt: row.last_message_at?.toISOString() ?? null,
    unreadCount: Number(row.unread_count) || 0,
  }));
}

export async function listThreadMessages(
  coachId: string,
  clientId: string,
  viewerId: string,
  isAdmin: boolean,
  limit = 50
): Promise<{ messages: CoachMessageRow[]; clientName: string; coachAvatarUrl: string | null }> {
  if (!(await coachMessagesTableExists())) {
    jsonError(503, "Messaging is not set up yet. Run database migrations.");
  }

  await assertCoachCanAccessClient(coachId, clientId, isAdmin);

  const clientRes = await query<{ display_name: string; username: string }>(
    `SELECT display_name, username FROM users WHERE id = $1 LIMIT 1`,
    [clientId]
  );
  const clientRow = clientRes.rows[0];
  if (!clientRow) {
    jsonError(404, "Client not found.");
  }

  const capped = Math.min(100, Math.max(1, limit));
  const [res, coachRes] = await Promise.all([
    query<{
      id: string;
      coach_id: string;
      client_id: string;
      sender_id: string;
      body: string;
      read_at: Date | null;
      created_at: Date;
      sender_display_name: string | null;
      sender_username: string;
      sender_avatar_data_url: string | null;
    }>(
      `SELECT m.id, m.coach_id, m.client_id, m.sender_id, m.body, m.read_at, m.created_at,
              sender.display_name AS sender_display_name,
              sender.username AS sender_username,
              sender.avatar_data_url AS sender_avatar_data_url
       FROM coach_messages m
       JOIN users sender ON sender.id = m.sender_id
       WHERE m.coach_id = $1 AND m.client_id = $2
       ORDER BY m.created_at ASC
       LIMIT $3`,
      [coachId, clientId, capped]
    ),
    query<{ avatar_data_url: string | null }>(
      `SELECT avatar_data_url FROM users WHERE id = $1 LIMIT 1`,
      [coachId]
    ),
  ]);

  return {
    clientName: clientRow.display_name?.trim() || clientRow.username,
    coachAvatarUrl: sanitizeAvatarSrc(coachRes.rows[0]?.avatar_data_url ?? null),
    messages: res.rows.map((row) => mapMessage(row, viewerId)),
  };
}

export async function listClientThreadMessages(
  clientId: string,
  limit = 50
): Promise<{
  messages: CoachMessageRow[];
  coachId: string;
  coachName: string;
  coachAvatarUrl: string | null;
  clientAvatarUrl: string | null;
  unreadCount: number;
}> {
  if (!(await coachMessagesTableExists())) {
    jsonError(503, "Messaging is not set up yet. Run database migrations.");
  }

  const coaching = await fetchMemberCoachingStatus(clientId);
  if (!coaching.isCoached || !coaching.coachId) {
    jsonError(403, "Link to a coach to use messaging.");
  }

  const coachId = coaching.coachId;
  const capped = Math.min(100, Math.max(1, limit));
  const [messagesRes, unreadRes, coachRes, clientRes] = await Promise.all([
    query<{
      id: string;
      coach_id: string;
      client_id: string;
      sender_id: string;
      body: string;
      read_at: Date | null;
      created_at: Date;
      sender_display_name: string | null;
      sender_username: string;
      sender_avatar_data_url: string | null;
    }>(
      `SELECT m.id, m.coach_id, m.client_id, m.sender_id, m.body, m.read_at, m.created_at,
              sender.display_name AS sender_display_name,
              sender.username AS sender_username,
              sender.avatar_data_url AS sender_avatar_data_url
       FROM coach_messages m
       JOIN users sender ON sender.id = m.sender_id
       WHERE m.coach_id = $1 AND m.client_id = $2
       ORDER BY m.created_at ASC
       LIMIT $3`,
      [coachId, clientId, capped]
    ),
    query<{ c: string }>(
      `SELECT COUNT(*)::text AS c
       FROM coach_messages
       WHERE coach_id = $1 AND client_id = $2 AND sender_id = $1 AND read_at IS NULL`,
      [coachId, clientId]
    ),
    query<{ avatar_data_url: string | null }>(
      `SELECT avatar_data_url FROM users WHERE id = $1 LIMIT 1`,
      [coachId]
    ),
    query<{ avatar_data_url: string | null }>(
      `SELECT avatar_data_url FROM users WHERE id = $1 LIMIT 1`,
      [clientId]
    ),
  ]);

  return {
    coachId,
    coachName: coaching.coachDisplayName?.trim() || "Your coach",
    coachAvatarUrl: sanitizeAvatarSrc(coachRes.rows[0]?.avatar_data_url ?? null),
    clientAvatarUrl: sanitizeAvatarSrc(clientRes.rows[0]?.avatar_data_url ?? null),
    unreadCount: Number(unreadRes.rows[0]?.c) || 0,
    messages: messagesRes.rows.map((row) => mapMessage(row, clientId)),
  };
}

export async function sendCoachThreadMessage(input: {
  coachId: string;
  clientId: string;
  senderId: string;
  body: string;
  isAdmin: boolean;
}): Promise<CoachMessageRow> {
  if (!(await coachMessagesTableExists())) {
    jsonError(503, "Messaging is not set up yet. Run database migrations.");
  }

  const body = (() => {
    try {
      return validateMessageBody(input.body);
    } catch (e) {
      jsonError(400, e instanceof Error ? e.message : "Invalid message.");
    }
  })();

  const coaching = await fetchMemberCoachingStatus(input.clientId);
  if (!coaching.isCoached || coaching.coachId !== input.coachId) {
    if (input.senderId === input.clientId) {
      jsonError(403, "You are not linked to this coach.");
    } else {
      await assertCoachCanAccessClient(input.coachId, input.clientId, input.isAdmin);
    }
  } else if (input.senderId !== input.clientId) {
    await assertCoachCanAccessClient(input.coachId, input.clientId, input.isAdmin);
  }

  if (input.senderId !== input.clientId && input.senderId !== input.coachId) {
    jsonError(403, "You cannot send messages in this thread.");
  }

  const res = await query<{
    id: string;
    coach_id: string;
    client_id: string;
    sender_id: string;
    body: string;
    read_at: Date | null;
    created_at: Date;
  }>(
    `INSERT INTO coach_messages (coach_id, client_id, sender_id, body)
     VALUES ($1, $2, $3, $4)
     RETURNING id, coach_id, client_id, sender_id, body, read_at, created_at`,
    [input.coachId, input.clientId, input.senderId, body]
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(500, "Could not send message.");
  }

  const senderRes = await query<{
    display_name: string;
    username: string;
    avatar_data_url: string | null;
  }>(
    `SELECT display_name, username, avatar_data_url FROM users WHERE id = $1 LIMIT 1`,
    [input.senderId]
  );
  const senderRow = senderRes.rows[0];
  const senderName =
    senderRow?.display_name?.trim() ||
    senderRow?.username ||
    "Someone";

  const recipientId = input.senderId === input.clientId ? input.coachId : input.clientId;
  const linkPath = recipientId === input.coachId ? "/coach/messaging" : "/messaging";
  await createUserNotification({
    userId: recipientId,
    type: "message",
    title: `New message from ${senderName}`,
    body: body.length > 160 ? `${body.slice(0, 157)}…` : body,
    linkPath,
  });

  return mapMessage(
    {
      ...row,
      sender_display_name: senderRow?.display_name ?? null,
      sender_username: senderRow?.username ?? "",
      sender_avatar_data_url: senderRow?.avatar_data_url ?? null,
    },
    input.senderId
  );
}

export async function markCoachThreadRead(input: {
  coachId: string;
  clientId: string;
  readerId: string;
  isAdmin: boolean;
}): Promise<{ marked: number }> {
  if (!(await coachMessagesTableExists())) {
    return { marked: 0 };
  }

  if (input.readerId === input.clientId) {
    const coaching = await fetchMemberCoachingStatus(input.clientId);
    if (!coaching.isCoached || coaching.coachId !== input.coachId) {
      jsonError(403, "You are not linked to this coach.");
    }
  } else {
    await assertCoachCanAccessClient(input.coachId, input.clientId, input.isAdmin);
  }

  const res = await query<{ id: string }>(
    `UPDATE coach_messages
     SET read_at = NOW()
     WHERE coach_id = $1
       AND client_id = $2
       AND sender_id <> $3
       AND read_at IS NULL
     RETURNING id`,
    [input.coachId, input.clientId, input.readerId]
  );
  return { marked: res.rows.length };
}

export { formatRelativeTime };

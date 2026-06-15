import type { Context } from "hono";
import {
  adminLoginFailureLabel,
  type LoginFailureReason,
} from "../lib/login-failure.js";
import {
  loginEventsHasFailureReasonColumn,
  loginEventsTableExists,
} from "../lib/db-schema.js";
import { query } from "../db.js";

export type FailedLoginEvent = {
  id: string;
  username: string;
  failureReason: string | null;
  failureReasonLabel: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
};

export async function recordLoginEvent(
  c: Context,
  opts: {
    userId: string | null;
    username: string;
    success: boolean;
    failureReason?: LoginFailureReason | null;
  }
): Promise<void> {
  if (!(await loginEventsTableExists())) {
    return;
  }

  const ip =
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    c.req.header("x-real-ip") ||
    null;
  const userAgent = c.req.header("user-agent") ?? null;

  try {
    if (await loginEventsHasFailureReasonColumn()) {
      await query(
        `INSERT INTO login_events (user_id, username, success, ip_address, user_agent, failure_reason)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          opts.userId,
          opts.username,
          opts.success,
          ip,
          userAgent,
          opts.success ? null : (opts.failureReason ?? null),
        ]
      );
    } else {
      await query(
        `INSERT INTO login_events (user_id, username, success, ip_address, user_agent)
         VALUES ($1, $2, $3, $4, $5)`,
        [opts.userId, opts.username, opts.success, ip, userAgent]
      );
    }
  } catch (err) {
    console.warn(
      "login_events insert failed:",
      err instanceof Error ? err.message : err
    );
  }
}

export async function listFailedLoginEventsForUser(
  userId: string,
  username: string,
  limit = 200
): Promise<FailedLoginEvent[]> {
  if (!(await loginEventsTableExists())) {
    return [];
  }

  const hasReasonCol = await loginEventsHasFailureReasonColumn();
  const reasonSelect = hasReasonCol ? "failure_reason" : "NULL::varchar AS failure_reason";

  const res = await query<{
    id: string;
    username: string;
    failure_reason: string | null;
    ip_address: string | null;
    user_agent: string | null;
    created_at: Date;
  }>(
    `SELECT id::text, username, ${reasonSelect}, ip_address, user_agent, created_at
     FROM login_events
     WHERE success = FALSE
       AND (user_id = $1 OR LOWER(username) = LOWER($2))
     ORDER BY created_at DESC
     LIMIT $3`,
    [userId, username, limit]
  );

  return res.rows.map((row) => ({
    id: row.id,
    username: row.username,
    failureReason: row.failure_reason,
    failureReasonLabel: adminLoginFailureLabel(row.failure_reason),
    ipAddress: row.ip_address,
    userAgent: row.user_agent,
    createdAt: row.created_at.toISOString(),
  }));
}

import type { Context } from "hono";
import { query } from "../db.js";

export async function recordLoginEvent(
  c: Context,
  opts: {
    userId: string | null;
    username: string;
    success: boolean;
  }
): Promise<void> {
  const ip =
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    c.req.header("x-real-ip") ||
    null;
  const userAgent = c.req.header("user-agent") ?? null;
  await query(
    `INSERT INTO login_events (user_id, username, success, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [opts.userId, opts.username, opts.success, ip, userAgent]
  );
}

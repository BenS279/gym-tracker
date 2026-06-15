import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { query } from "../../db.js";
import {
  adminLoginFailureLabel,
} from "../../lib/login-failure.js";
import {
  loginEventsHasFailureReasonColumn,
  loginEventsTableExists,
} from "../../lib/db-schema.js";

export const adminActivityRoutes = new Hono();

adminActivityRoutes.get("/", async (c) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(c.req.query("limit") || 30)));

    const hasFailureReason =
      (await loginEventsTableExists()) && (await loginEventsHasFailureReasonColumn());
    const failureReasonSelect = hasFailureReason
      ? "failure_reason"
      : "NULL::varchar AS failure_reason";

    const [logins, audits, userCounts] = await Promise.all([
      query<{
        id: string;
        user_id: string | null;
        username: string;
        success: boolean;
        failure_reason: string | null;
        ip_address: string | null;
        created_at: Date;
      }>(
        `SELECT id::text, user_id, username, success, ${failureReasonSelect}, ip_address, created_at
         FROM login_events
         ORDER BY created_at DESC
         LIMIT $1`,
        [limit]
      ),
      query<{
        id: string;
        admin_id: string;
        action: string;
        target_type: string | null;
        target_id: string | null;
        metadata: Record<string, unknown>;
        created_at: Date;
      }>(
        `SELECT id::text, admin_id, action, target_type, target_id, metadata, created_at
         FROM admin_audit_log
         ORDER BY created_at DESC
         LIMIT $1`,
        [limit]
      ),
      query<{ active: string; blocked: string; deleted: string; total: string }>(
        `SELECT
           COUNT(*) FILTER (WHERE deleted_at IS NULL AND status = 'active')::text AS active,
           COUNT(*) FILTER (WHERE status = 'blocked' AND deleted_at IS NULL)::text AS blocked,
           COUNT(*) FILTER (WHERE deleted_at IS NOT NULL)::text AS deleted,
           COUNT(*)::text AS total
         FROM users`
      ),
    ]);

    return c.json({
      stats: {
        usersActive: Number(userCounts.rows[0]?.active) || 0,
        usersBlocked: Number(userCounts.rows[0]?.blocked) || 0,
        usersDeleted: Number(userCounts.rows[0]?.deleted) || 0,
        usersTotal: Number(userCounts.rows[0]?.total) || 0,
      },
      recentLogins: logins.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        username: r.username,
        success: r.success,
        failureReason: r.failure_reason,
        failureReasonLabel: adminLoginFailureLabel(r.failure_reason),
        ipAddress: r.ip_address,
        createdAt: r.created_at.toISOString(),
      })),
      recentAudit: audits.rows.map((r) => ({
        id: r.id,
        adminId: r.admin_id,
        action: r.action,
        targetType: r.target_type,
        targetId: r.target_id,
        metadata: r.metadata,
        createdAt: r.created_at.toISOString(),
      })),
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

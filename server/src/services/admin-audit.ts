import { query } from "../db.js";

export async function recordAdminAudit(
  adminId: string,
  action: string,
  opts?: {
    targetType?: string;
    targetId?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  await query(
    `INSERT INTO admin_audit_log (admin_id, action, target_type, target_id, metadata)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [
      adminId,
      action,
      opts?.targetType ?? null,
      opts?.targetId ?? null,
      JSON.stringify(opts?.metadata ?? {}),
    ]
  );
}

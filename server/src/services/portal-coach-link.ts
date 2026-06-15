import { query } from "../db.js";
import { coachClientsTableExists } from "../lib/db-schema.js";

export type MemberPortalLoginResult = "allowed" | "wrong_coach";

/**
 * Resolve whether a member may sign in on a coach-branded portal host.
 * Creates or reactivates the coach–client link when appropriate.
 */
export async function resolveMemberPortalLogin(
  clientId: string,
  portalCoachId: string
): Promise<MemberPortalLoginResult> {
  if (!(await coachClientsTableExists())) {
    return "wrong_coach";
  }

  const direct = await query<{ status: string }>(
    `SELECT status FROM coach_clients
     WHERE client_id = $1 AND coach_id = $2
     LIMIT 1`,
    [clientId, portalCoachId]
  );
  const directRow = direct.rows[0];
  if (directRow) {
    if (directRow.status !== "active") {
      await query(
        `UPDATE coach_clients
         SET status = 'active', coach_manages_plans = COALESCE(coach_manages_plans, TRUE)
         WHERE client_id = $1 AND coach_id = $2`,
        [clientId, portalCoachId]
      );
    }
    return "allowed";
  }

  const otherCoach = await query<{ coach_id: string }>(
    `SELECT coach_id FROM coach_clients
     WHERE client_id = $1 AND status = 'active'
     LIMIT 1`,
    [clientId]
  );
  if (otherCoach.rows[0] && otherCoach.rows[0].coach_id !== portalCoachId) {
    return "wrong_coach";
  }

  await query(
    `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
     VALUES ($1, $2, 'active', TRUE)
     ON CONFLICT (client_id) DO UPDATE SET
       coach_id = EXCLUDED.coach_id,
       status = 'active',
       coach_manages_plans = EXCLUDED.coach_manages_plans`,
    [portalCoachId, clientId]
  );

  return "allowed";
}

export async function linkMemberToPortalCoach(
  clientId: string,
  portalCoachId: string
): Promise<void> {
  if (!(await coachClientsTableExists())) {
    return;
  }

  const coach = await query<{ id: string; role: string }>(
    `SELECT id, role FROM users
     WHERE id = $1 AND role = 'coach' AND status = 'active' AND deleted_at IS NULL
     LIMIT 1`,
    [portalCoachId]
  );
  if (!coach.rows[0]) {
    return;
  }

  const otherCoach = await query<{ coach_id: string }>(
    `SELECT coach_id FROM coach_clients
     WHERE client_id = $1 AND status = 'active'
     LIMIT 1`,
    [clientId]
  );
  if (otherCoach.rows[0] && otherCoach.rows[0].coach_id !== portalCoachId) {
    return;
  }

  await query(
    `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
     VALUES ($1, $2, 'active', TRUE)
     ON CONFLICT (client_id) DO UPDATE SET
       coach_id = EXCLUDED.coach_id,
       status = 'active',
       coach_manages_plans = EXCLUDED.coach_manages_plans`,
    [portalCoachId, clientId]
  );
}

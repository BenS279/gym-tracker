import { query } from "../db.js";
import { coachClientLinkRequestsTableExists, coachClientsTableExists } from "../lib/db-schema.js";
import { getCoachPortalBySubdomain } from "./coach-portals.js";

export type MemberPortalLoginResult = "allowed" | "wrong_coach";

async function reactivateCoachClientLink(
  clientId: string,
  coachId: string
): Promise<void> {
  await query(
    `UPDATE coach_clients
     SET status = 'active', coach_manages_plans = COALESCE(coach_manages_plans, TRUE)
     WHERE client_id = $1 AND coach_id = $2`,
    [clientId, coachId]
  );
}

/**
 * Resolve whether a member may sign in on a coach-branded portal host.
 * Creates or reactivates the coach–client link when appropriate.
 */
export async function resolveMemberPortalLogin(
  clientId: string,
  portalCoachId: string,
  portalSlug?: string | null
): Promise<MemberPortalLoginResult> {
  if (!(await coachClientsTableExists())) {
    return "wrong_coach";
  }

  let effectivePortalCoachId = portalCoachId;
  if (portalSlug?.trim()) {
    const portal = await getCoachPortalBySubdomain(portalSlug);
    if (portal) {
      effectivePortalCoachId = portal.coachId;
    }
  }

  const assigned = await query<{ coach_id: string; status: string }>(
    `SELECT coach_id, status FROM coach_clients WHERE client_id = $1 LIMIT 1`,
    [clientId]
  );
  const assignedRow = assigned.rows[0];
  if (assignedRow?.coach_id === effectivePortalCoachId) {
    if (assignedRow.status !== "active") {
      await reactivateCoachClientLink(clientId, effectivePortalCoachId);
    }
    return "allowed";
  }

  if (
    assignedRow &&
    assignedRow.coach_id !== effectivePortalCoachId &&
    assignedRow.status === "active"
  ) {
    return "wrong_coach";
  }

  if (await coachClientLinkRequestsTableExists()) {
    const accepted = await query<{ coach_id: string }>(
      `SELECT coach_id FROM coach_client_link_requests
       WHERE client_id = $1 AND coach_id = $2 AND status = 'accepted'
       LIMIT 1`,
      [clientId, effectivePortalCoachId]
    );
    if (accepted.rows[0]) {
      await query(
        `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
         VALUES ($1, $2, 'active', TRUE)
         ON CONFLICT (client_id) DO UPDATE SET
           coach_id = EXCLUDED.coach_id,
           status = 'active',
           coach_manages_plans = EXCLUDED.coach_manages_plans`,
        [effectivePortalCoachId, clientId]
      );
      return "allowed";
    }
  }

  if (assignedRow && assignedRow.status === "active") {
    return "wrong_coach";
  }

  await query(
    `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
     VALUES ($1, $2, 'active', TRUE)
     ON CONFLICT (client_id) DO UPDATE SET
       coach_id = EXCLUDED.coach_id,
       status = 'active',
       coach_manages_plans = EXCLUDED.coach_manages_plans`,
    [effectivePortalCoachId, clientId]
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

  const assigned = await query<{ coach_id: string; status: string }>(
    `SELECT coach_id, status FROM coach_clients WHERE client_id = $1 LIMIT 1`,
    [clientId]
  );
  const assignedRow = assigned.rows[0];
  if (assignedRow?.status === "active" && assignedRow.coach_id !== portalCoachId) {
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

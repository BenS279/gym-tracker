import { query } from "../db.js";
import { coachClientsTableExists } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import { findCoachIdByCode } from "../lib/coach-code.js";
import {
  assertCoachPortalBillingAccess,
  ensureCoachSubscription,
} from "./coach-subscription.js";
import { fetchMemberCoachingStatus } from "./coaching-access.js";

export async function linkMemberToCoachByCode(
  clientId: string,
  coachCode: string
): Promise<{ coachId: string; coachDisplayName: string }> {
  if (!(await coachClientsTableExists())) {
    jsonError(503, "Coaching is not set up yet. Run database migrations.");
  }

  const code = coachCode.trim();
  if (!code) {
    jsonError(400, "Coach code is required.");
  }

  const roleRes = await query<{ role: string }>(
    `SELECT role FROM users WHERE id = $1 LIMIT 1`,
    [clientId]
  );
  const role = roleRes.rows[0]?.role;
  if (role !== "user") {
    jsonError(400, "Only member accounts can link to a coach.");
  }

  const coaching = await fetchMemberCoachingStatus(clientId);
  if (coaching.isCoached && coaching.coachId) {
    const linkedCoachId = await findCoachIdByCode(code);
    if (linkedCoachId && linkedCoachId === coaching.coachId) {
      return {
        coachId: coaching.coachId,
        coachDisplayName: coaching.coachDisplayName?.trim() || "Your coach",
      };
    }
    jsonError(
      409,
      "You already have a coach. Contact support if you need to change coaches."
    );
  }

  const coachId = await findCoachIdByCode(code);
  if (!coachId) {
    jsonError(400, "Coach code not found. Check the code and try again.");
  }

  await ensureCoachSubscription(coachId);
  await assertCoachPortalBillingAccess(coachId);

  const coachRes = await query<{ display_name: string }>(
    `SELECT display_name FROM users WHERE id = $1 LIMIT 1`,
    [coachId]
  );
  const coachDisplayName = coachRes.rows[0]?.display_name?.trim() || "Your coach";

  await query(
    `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
     VALUES ($1, $2, 'active', TRUE)
     ON CONFLICT (client_id) DO UPDATE SET
       coach_id = EXCLUDED.coach_id,
       status = 'active',
       coach_manages_plans = TRUE`,
    [coachId, clientId]
  );

  return { coachId, coachDisplayName };
}

export type CoachClientLinkStatus = "active" | "paused" | "archived";

export async function updateCoachClientLinkStatus(
  coachId: string,
  clientId: string,
  isAdmin: boolean,
  status: CoachClientLinkStatus
): Promise<{ clientId: string; status: CoachClientLinkStatus }> {
  if (isAdmin) {
    const res = await query<{ client_id: string }>(
      `UPDATE coach_clients
       SET status = $2
       WHERE client_id = $1
       RETURNING client_id`,
      [clientId, status]
    );
    if (!res.rows[0]) {
      jsonError(404, "Coach–client link not found.");
    }
    return { clientId, status };
  }

  const link = await query<{ coach_id: string }>(
    `SELECT coach_id FROM coach_clients WHERE client_id = $1 AND coach_id = $2 LIMIT 1`,
    [clientId, coachId]
  );
  if (!link.rows[0]) {
    jsonError(403, "You do not have access to this client.");
  }

  const res = await query<{ client_id: string }>(
    `UPDATE coach_clients
     SET status = $3
     WHERE coach_id = $1 AND client_id = $2
     RETURNING client_id`,
    [coachId, clientId, status]
  );
  if (!res.rows[0]) {
    jsonError(404, "Coach–client link not found.");
  }
  return { clientId, status };
}

import { query } from "../db.js";
import { coachClientsTableExists } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import { DEFAULT_WEEKLY_CHECK_IN_DAY } from "../lib/weekly-check-in-constants.js";

export interface MemberCoachingStatus {
  isCoached: boolean;
  coachManagesPlans: boolean;
  coachId: string | null;
  coachDisplayName: string | null;
}

const NO_COACHING: MemberCoachingStatus = {
  isCoached: false,
  coachManagesPlans: false,
  coachId: null,
  coachDisplayName: null,
};

export async function fetchMemberCoachingStatus(
  clientId: string
): Promise<MemberCoachingStatus> {
  if (!(await coachClientsTableExists())) {
    return NO_COACHING;
  }

  const res = await query<{
    coach_id: string;
    coach_manages_plans: boolean;
    display_name: string;
  }>(
    `SELECT cc.coach_id, cc.coach_manages_plans, u.display_name
     FROM coach_clients cc
     JOIN users u ON u.id = cc.coach_id
     WHERE cc.client_id = $1 AND cc.status = 'active'
     LIMIT 1`,
    [clientId]
  );
  const row = res.rows[0];
  if (!row) {
    return NO_COACHING;
  }

  return {
    isCoached: true,
    coachManagesPlans: row.coach_manages_plans,
    coachId: row.coach_id,
    coachDisplayName: row.display_name,
  };
}

/** True when the coach portal locks workout/nutrition/check-in plan editing for this member. */
export function coachManagesMemberPlans(status: MemberCoachingStatus): boolean {
  return status.isCoached && status.coachManagesPlans;
}

/** Members may edit plans unless their coach has plan management enabled. */
export function memberCanEditPlans(status: MemberCoachingStatus): boolean {
  return !coachManagesMemberPlans(status);
}

export async function assertMemberCanEditPlans(userId: string): Promise<void> {
  const status = await fetchMemberCoachingStatus(userId);
  if (!memberCanEditPlans(status)) {
    const coach = status.coachDisplayName?.trim();
    jsonError(
      403,
      coach
        ? `${coach} builds your workout and nutrition plans in the coach portal. Ask your coach to make changes.`
        : "Your coach builds your workout and nutrition plans in the coach portal. Ask your coach to make changes."
    );
  }
}

/** Members may edit the daily check-in form unless coach plan management is enabled. */
export function memberCanEditCheckInForm(status: MemberCoachingStatus): boolean {
  return !coachManagesMemberPlans(status);
}

export async function assertMemberCanEditCheckInForm(userId: string): Promise<void> {
  const status = await fetchMemberCoachingStatus(userId);
  if (!memberCanEditCheckInForm(status)) {
    const coach = status.coachDisplayName?.trim();
    jsonError(
      403,
      coach
        ? `${coach} configures your daily check-in form in the coach portal. Ask your coach to make changes.`
        : "Your coach configures your daily check-in form in the coach portal. Ask your coach to make changes."
    );
  }
}

export function isSelfCoachClientLink(coachId: string, clientId: string): boolean {
  return coachId === clientId;
}

export async function assertCoachCanAccessClient(
  coachId: string,
  clientId: string,
  isAdmin = false
): Promise<void> {
  if (isAdmin) return;

  if (!(await coachClientsTableExists())) {
    jsonError(503, "Coaching is not set up yet. Run database migrations.");
  }

  const res = await query<{ coach_id: string }>(
    `SELECT coach_id FROM coach_clients
     WHERE client_id = $1 AND coach_id = $2 AND status = 'active'
     LIMIT 1`,
    [clientId, coachId]
  );
  if (!res.rows[0]) {
    jsonError(403, "You do not have access to this client.");
  }
}

export async function getClientWeeklyCheckInDay(clientId: string): Promise<number> {
  if (!(await coachClientsTableExists())) return DEFAULT_WEEKLY_CHECK_IN_DAY;

  const res = await query<{ weekly_check_in_day: number }>(
    `SELECT weekly_check_in_day
     FROM coach_clients
     WHERE client_id = $1 AND status = 'active'
     LIMIT 1`,
    [clientId]
  );
  const day = res.rows[0]?.weekly_check_in_day;
  if (day == null || !Number.isFinite(Number(day))) return DEFAULT_WEEKLY_CHECK_IN_DAY;
  return Math.min(6, Math.max(0, Math.trunc(Number(day))));
}

export async function saveClientWeeklyCheckInDay(
  coachId: string,
  clientId: string,
  isAdmin: boolean,
  day: number
): Promise<{ weeklyCheckInDay: number }> {
  await assertCoachCanAccessClient(coachId, clientId, isAdmin);

  const d = Math.trunc(day);
  if (!Number.isFinite(d) || d < 0 || d > 6) {
    jsonError(400, "weeklyCheckInDay must be 0–6 (Sunday–Saturday).");
  }

  const res = await query(
    `UPDATE coach_clients
     SET weekly_check_in_day = $3
     WHERE client_id = $1 AND coach_id = $2 AND status = 'active'
     RETURNING client_id`,
    [clientId, coachId, d]
  );
  if (!res.rowCount) {
    jsonError(404, "Active coach–client link not found.");
  }
  return { weeklyCheckInDay: d };
}

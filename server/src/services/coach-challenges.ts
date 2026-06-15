import { query } from "../db.js";
import { jsonError } from "../lib/http.js";
import { fetchMemberCoachingStatus } from "./coaching-access.js";

export interface ClientChallenge {
  id: number;
  title: string;
  description: string | null;
  goalType: string;
  goalTarget: number;
  startDate: string;
  endDate: string;
  enrolled: boolean;
  progress: number;
  completed: boolean;
}

function parseDate(raw: unknown): string {
  const date = String(raw ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    jsonError(400, "Invalid date format.");
  }
  return date;
}

async function countCheckInsInRange(
  userId: string,
  startDate: string,
  endDate: string
): Promise<number> {
  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM daily_log
     WHERE user_id = $1
       AND date >= $2::date
       AND date <= $3::date
       AND submitted_at IS NOT NULL`,
    [userId, startDate, endDate]
  );
  return Number(res.rows[0]?.c) || 0;
}

export async function listClientChallenges(userId: string): Promise<{
  coachName: string;
  challenges: ClientChallenge[];
}> {
  const coaching = await fetchMemberCoachingStatus(userId);
  if (!coaching.isCoached || !coaching.coachId) {
    return { coachName: coaching.coachDisplayName ?? "Your coach", challenges: [] };
  }

  const res = await query<{
    id: string;
    title: string;
    description: string | null;
    goal_type: string;
    goal_target: number;
    start_date: string;
    end_date: string;
    enrolled: boolean;
  }>(
    `SELECT c.id::text AS id, c.title, c.description, c.goal_type, c.goal_target,
            c.start_date::text AS start_date, c.end_date::text AS end_date,
            (e.client_id IS NOT NULL) AS enrolled
     FROM coach_challenges c
     LEFT JOIN coach_challenge_enrollments e
       ON e.challenge_id = c.id AND e.client_id = $2
     WHERE c.coach_id = $1 AND c.active = true
     ORDER BY c.start_date DESC, c.id DESC`,
    [coaching.coachId, userId]
  );

  const challenges: ClientChallenge[] = [];
  for (const row of res.rows) {
    const startDate = String(row.start_date).slice(0, 10);
    const endDate = String(row.end_date).slice(0, 10);
    const progress = row.enrolled
      ? await countCheckInsInRange(userId, startDate, endDate)
      : 0;
    challenges.push({
      id: Number(row.id),
      title: row.title,
      description: row.description,
      goalType: row.goal_type,
      goalTarget: row.goal_target,
      startDate,
      endDate,
      enrolled: row.enrolled,
      progress,
      completed: row.enrolled && progress >= row.goal_target,
    });
  }

  return { coachName: coaching.coachDisplayName ?? "Your coach", challenges };
}

export async function enrollClientInChallenge(userId: string, challengeId: number) {
  const coaching = await fetchMemberCoachingStatus(userId);
  if (!coaching.isCoached || !coaching.coachId) {
    jsonError(403, "Link to a coach to join challenges.");
  }

  const challengeRes = await query<{ id: string; coach_id: string; active: boolean }>(
    `SELECT id::text AS id, coach_id, active FROM coach_challenges
     WHERE id = $1 AND coach_id = $2 LIMIT 1`,
    [challengeId, coaching.coachId]
  );
  const challenge = challengeRes.rows[0];
  if (!challenge || !challenge.active) {
    jsonError(404, "Challenge not found.");
  }

  await query(
    `INSERT INTO coach_challenge_enrollments (challenge_id, client_id, joined_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (challenge_id, client_id) DO NOTHING`,
    [challengeId, userId]
  );

  return listClientChallenges(userId);
}

export async function listCoachChallenges(coachId: string) {
  const res = await query<{
    id: string;
    title: string;
    description: string | null;
    goal_type: string;
    goal_target: number;
    start_date: string;
    end_date: string;
    active: boolean;
    participant_count: string;
  }>(
    `SELECT c.id::text AS id, c.title, c.description, c.goal_type, c.goal_target,
            c.start_date::text AS start_date, c.end_date::text AS end_date, c.active,
            COUNT(e.client_id)::text AS participant_count
     FROM coach_challenges c
     LEFT JOIN coach_challenge_enrollments e ON e.challenge_id = c.id
     WHERE c.coach_id = $1
     GROUP BY c.id
     ORDER BY c.start_date DESC, c.id DESC`,
    [coachId]
  );
  return {
    challenges: res.rows.map((row) => ({
      id: Number(row.id),
      title: row.title,
      description: row.description,
      goalType: row.goal_type,
      goalTarget: row.goal_target,
      startDate: String(row.start_date).slice(0, 10),
      endDate: String(row.end_date).slice(0, 10),
      active: row.active,
      participantCount: Number(row.participant_count) || 0,
    })),
  };
}

export async function createCoachChallenge(
  coachId: string,
  body: Record<string, unknown>
) {
  const title = String(body.title ?? "").trim().slice(0, 120);
  if (!title) jsonError(400, "title is required.");
  const description =
    body.description == null ? null : String(body.description).trim().slice(0, 500) || null;
  const goalType = body.goalType === "check_ins" ? "check_ins" : "check_ins";
  const goalTarget = Math.trunc(Number(body.goalTarget ?? 7));
  if (goalTarget < 1 || goalTarget > 365) {
    jsonError(400, "goalTarget must be between 1 and 365.");
  }
  const startDate = parseDate(body.startDate);
  const endDate = parseDate(body.endDate);
  if (endDate < startDate) jsonError(400, "endDate must be on or after startDate.");

  const res = await query<{ id: string }>(
    `INSERT INTO coach_challenges (
       coach_id, title, description, goal_type, goal_target, start_date, end_date, active
     ) VALUES ($1, $2, $3, $4, $5, $6::date, $7::date, true)
     RETURNING id::text AS id`,
    [coachId, title, description, goalType, goalTarget, startDate, endDate]
  );
  return { id: Number(res.rows[0]?.id) };
}

export async function updateCoachChallenge(
  coachId: string,
  challengeId: number,
  body: Record<string, unknown>
) {
  const existing = await query<{ id: string }>(
    `SELECT id::text AS id FROM coach_challenges
     WHERE id = $1 AND coach_id = $2 LIMIT 1`,
    [challengeId, coachId]
  );
  if (!existing.rows[0]) jsonError(404, "Challenge not found.");

  const title = body.title != null ? String(body.title).trim().slice(0, 120) : undefined;
  if (title !== undefined && !title) jsonError(400, "title cannot be empty.");
  const description =
    body.description === undefined
      ? undefined
      : body.description == null
        ? null
        : String(body.description).trim().slice(0, 500) || null;
  const goalTarget =
    body.goalTarget != null ? Math.trunc(Number(body.goalTarget)) : undefined;
  if (goalTarget !== undefined && (goalTarget < 1 || goalTarget > 365)) {
    jsonError(400, "goalTarget must be between 1 and 365.");
  }
  const startDate = body.startDate != null ? parseDate(body.startDate) : undefined;
  const endDate = body.endDate != null ? parseDate(body.endDate) : undefined;
  if (startDate && endDate && endDate < startDate) {
    jsonError(400, "endDate must be on or after startDate.");
  }
  const active = body.active != null ? Boolean(body.active) : undefined;

  const sets: string[] = [];
  const params: unknown[] = [];
  const add = (col: string, val: unknown) => {
    params.push(val);
    sets.push(`${col} = $${params.length}`);
  };
  if (title !== undefined) add("title", title);
  if (description !== undefined) add("description", description);
  if (goalTarget !== undefined) add("goal_target", goalTarget);
  if (startDate !== undefined) add("start_date", startDate);
  if (endDate !== undefined) add("end_date", endDate);
  if (active !== undefined) add("active", active);
  if (!sets.length) jsonError(400, "No fields to update.");

  params.push(challengeId, coachId);
  await query(
    `UPDATE coach_challenges SET ${sets.join(", ")}
     WHERE id = $${params.length - 1} AND coach_id = $${params.length}`,
    params
  );
  return listCoachChallenges(coachId);
}

export async function deleteCoachChallenge(coachId: string, challengeId: number) {
  const res = await query(
    `DELETE FROM coach_challenges WHERE id = $1 AND coach_id = $2`,
    [challengeId, coachId]
  );
  if (res.rowCount === 0) jsonError(404, "Challenge not found.");
  return listCoachChallenges(coachId);
}

export async function unenrollClientFromChallenge(userId: string, challengeId: number) {
  const coaching = await fetchMemberCoachingStatus(userId);
  if (!coaching.isCoached || !coaching.coachId) {
    jsonError(403, "Link to a coach to manage challenges.");
  }

  const challengeRes = await query<{ id: string }>(
    `SELECT id::text AS id FROM coach_challenges
     WHERE id = $1 AND coach_id = $2 LIMIT 1`,
    [challengeId, coaching.coachId]
  );
  if (!challengeRes.rows[0]) jsonError(404, "Challenge not found.");

  await query(
    `DELETE FROM coach_challenge_enrollments
     WHERE challenge_id = $1 AND client_id = $2`,
    [challengeId, userId]
  );

  return listClientChallenges(userId);
}

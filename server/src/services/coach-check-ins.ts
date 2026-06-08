import { query } from "../db.js";
import { coachClientsTableExists } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";

export interface CoachCheckInEntry {
  date: string;
  weightKg: number | null;
  steps: number | null;
  cardioCalories: number | null;
  trainedToday: boolean | null;
  offplanMeal: string | null;
  dailyEnergy: number | null;
  notes: string | null;
  submittedAt: string | null;
}

export interface CoachCheckInSubmission extends CoachCheckInEntry {
  clientId: string;
  displayName: string;
}

interface DailyLogRow {
  date: string;
  weight_kg: string | null;
  steps: number | null;
  cardio_calories: string | null;
  trained_today: boolean | null;
  offplan_meal: string | null;
  daily_energy: number | null;
  notes: string | null;
  submitted_at: Date | null;
  client_id: string;
  display_name: string;
}

function mapRow(row: DailyLogRow): CoachCheckInSubmission {
  return {
    clientId: row.client_id,
    displayName: row.display_name,
    date: String(row.date).slice(0, 10),
    weightKg: row.weight_kg != null ? Number(row.weight_kg) : null,
    steps: row.steps,
    cardioCalories: row.cardio_calories != null ? Number(row.cardio_calories) : null,
    trainedToday: row.trained_today,
    offplanMeal: row.offplan_meal,
    dailyEnergy: row.daily_energy,
    notes: row.notes,
    submittedAt: row.submitted_at ? row.submitted_at.toISOString() : null,
  };
}

export async function listCoachCheckIns(
  coachId: string,
  isAdmin: boolean,
  opts: { days?: number; limit?: number; submittedOnly?: boolean }
): Promise<CoachCheckInSubmission[]> {
  if (!(await coachClientsTableExists())) {
    jsonError(503, "Coaching is not set up yet. Run database migrations.");
  }

  const days = Math.min(365, Math.max(1, opts.days ?? 30));
  const limit = Math.min(200, Math.max(1, opts.limit ?? 50));
  const coachClause = isAdmin ? "" : "AND cc.coach_id = $1";
  const params: unknown[] = isAdmin ? [days, limit] : [coachId, days, limit];

  const submittedClause = opts.submittedOnly !== false ? "AND dl.submitted_at IS NOT NULL" : "";

  const res = await query<DailyLogRow>(
    `SELECT dl.date::text AS date, dl.weight_kg, dl.steps, dl.cardio_calories,
            dl.trained_today, dl.offplan_meal, dl.daily_energy, dl.notes, dl.submitted_at,
            u.id AS client_id, u.display_name
     FROM daily_log dl
     JOIN users u ON u.id = dl.user_id
     JOIN coach_clients cc ON cc.client_id = dl.user_id AND cc.status = 'active'
     WHERE dl.date >= CURRENT_DATE - $${isAdmin ? 1 : 2}::int
       ${submittedClause}
       ${coachClause}
     ORDER BY COALESCE(dl.submitted_at, dl.date::timestamptz) DESC, dl.date DESC
     LIMIT $${isAdmin ? 2 : 3}`,
    params
  );

  return res.rows.map(mapRow);
}

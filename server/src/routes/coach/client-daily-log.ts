import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { query } from "../../db.js";
import { rethrowHttpException } from "../../lib/http.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";

interface DailyLogRow {
  date: string;
  weightKg: string | null;
  steps: number | null;
  cardioCalories: string | null;
  trainedToday: boolean | null;
  offplanMeal: string | null;
  dailyEnergy: number | null;
  notes: string | null;
  customFieldsJson: unknown;
  submittedAt: Date | null;
}

const SELECT_FIELDS = `date::text AS date, weight_kg AS "weightKg", steps,
  cardio_calories AS "cardioCalories", trained_today AS "trainedToday",
  offplan_meal AS "offplanMeal", daily_energy AS "dailyEnergy", notes,
  custom_fields_json AS "customFieldsJson", submitted_at AS "submittedAt"`;

function normalizeRow(row: DailyLogRow): Record<string, unknown> {
  return {
    date: String(row.date).slice(0, 10),
    weightKg: row.weightKg != null ? Number(row.weightKg) : null,
    steps: row.steps,
    cardioCalories: row.cardioCalories != null ? Number(row.cardioCalories) : null,
    trainedToday: row.trainedToday,
    offplanMeal: row.offplanMeal,
    dailyEnergy: row.dailyEnergy,
    notes: row.notes,
    submittedAt: row.submittedAt
      ? new Date(row.submittedAt).toISOString().slice(0, 19).replace("T", " ")
      : null,
  };
}

export const clientDailyLogRoutes = new Hono();

clientDailyLogRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const res = await query<DailyLogRow>(
      `SELECT ${SELECT_FIELDS} FROM daily_log WHERE user_id = $1 ORDER BY date ASC`,
      [clientId]
    );
    return c.json({ entries: res.rows.map(normalizeRow) });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

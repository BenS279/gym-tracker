import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { query } from "../../db.js";
import { rethrowHttpException } from "../../lib/http.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";

interface DailyNutritionLogRow {
  date: string;
  mealsJson: unknown;
  targetPlan: string;
  notes: string | null;
  submittedAt: Date | null;
}

const SELECT_FIELDS = `date::text AS date, meals_json AS "mealsJson",
  target_plan AS "targetPlan", notes, submitted_at AS "submittedAt"`;

function normalizeRow(row: DailyNutritionLogRow): Record<string, unknown> {
  const meals = Array.isArray(row.mealsJson) ? row.mealsJson : [];
  return {
    date: String(row.date).slice(0, 10),
    meals,
    targetPlan: row.targetPlan === "rest" ? "rest" : "training",
    notes: row.notes,
    submittedAt: row.submittedAt
      ? new Date(row.submittedAt).toISOString().slice(0, 19).replace("T", " ")
      : null,
  };
}

export const clientDailyNutritionLogRoutes = new Hono();

clientDailyNutritionLogRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const res = await query<DailyNutritionLogRow>(
      `SELECT ${SELECT_FIELDS} FROM daily_nutrition_log WHERE user_id = $1 ORDER BY date DESC LIMIT 90`,
      [clientId]
    );
    return c.json({ entries: res.rows.map(normalizeRow) });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

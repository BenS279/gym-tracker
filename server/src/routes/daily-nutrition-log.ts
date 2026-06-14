import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { ingredientIdsAllowedForUser } from "../lib/catalog-ingredient-access.js";
import { ensureCatalogApprovalColumns } from "../lib/ensure-catalog-approval-schema.js";
import { collectIngredientIdsFromMeals } from "../lib/meal-plan-content.js";
import {
  sanitizeDailyNutritionLogPayload,
  sanitizeTargetPlan,
} from "../lib/daily-nutrition-log-payload.js";
import { getDevDateHeader, jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";

interface DailyNutritionLogRow {
  date: string;
  mealsJson: unknown;
  targetPlan: string;
  notes: string | null;
  submittedAt: Date | null;
}

const SELECT_FIELDS = `date::text AS date, meals_json AS "mealsJson",
  target_plan AS "targetPlan", notes, submitted_at AS "submittedAt"`;

function parseDateParam(raw: string | undefined): string | null {
  if (raw == null) return null;
  const date = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    jsonError(400, "Invalid date format. Use YYYY-MM-DD.");
  }
  return date;
}

function normalizeRow(row: DailyNutritionLogRow | undefined): Record<string, unknown> | null {
  if (!row) return null;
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

function nullableNotes(body: Record<string, unknown>): string | null {
  if (!Object.prototype.hasOwnProperty.call(body, "notes") || body.notes === null) {
    return null;
  }
  const notes = String(body.notes).trim();
  return notes === "" ? null : notes.slice(0, 500);
}

export const dailyNutritionLogRoutes = new Hono();

dailyNutritionLogRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  const date = parseDateParam(c.req.query("date"));

  try {
    if (date) {
      const res = await query<DailyNutritionLogRow>(
        `SELECT ${SELECT_FIELDS} FROM daily_nutrition_log WHERE user_id = $1 AND date = $2::date LIMIT 1`,
        [userId, date]
      );
      return c.json({ entry: normalizeRow(res.rows[0]) });
    }

    const res = await query<DailyNutritionLogRow>(
      `SELECT ${SELECT_FIELDS} FROM daily_nutrition_log WHERE user_id = $1 ORDER BY date DESC LIMIT 90`,
      [userId]
    );
    return c.json({ entries: res.rows.map((row) => normalizeRow(row)!) });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

dailyNutritionLogRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  const date = parseDateParam(c.req.query("date"));
  if (!date) {
    return c.json({ error: "Missing date query parameter." }, 400);
  }

  const today = effectiveTodayIso(getDevDateHeader(c));
  if (date > today) {
    return c.json({ error: "You cannot log food for a future date." }, 400);
  }

  try {
    const body = await parseJsonBody(c);
    await ensureCatalogApprovalColumns();
    const meals = sanitizeDailyNutritionLogPayload(body.meals);
    const targetPlan = sanitizeTargetPlan(body.targetPlan);
    const notes = nullableNotes(body);

    const ingredientIds = collectIngredientIdsFromMeals(meals, null);
    if (ingredientIds.size > 0) {
      const ids = [...ingredientIds];
      const valid = await ingredientIdsAllowedForUser(ids, userId, false);
      for (const id of ids) {
        if (!valid.has(id)) {
          jsonError(400, "Invalid ingredient selected in one or more rows.");
        }
      }
    }

    await query(
      `INSERT INTO daily_nutrition_log (
         user_id, date, meals_json, target_plan, notes, submitted_at, updated_at
       ) VALUES (
         $1, $2::date, $3::jsonb, $4, $5, NOW(), NOW()
       )
       ON CONFLICT (user_id, date) DO UPDATE SET
         meals_json = EXCLUDED.meals_json,
         target_plan = EXCLUDED.target_plan,
         notes = EXCLUDED.notes,
         submitted_at = NOW(),
         updated_at = NOW()`,
      [userId, date, JSON.stringify(meals), targetPlan, notes]
    );

    const out = await query<DailyNutritionLogRow>(
      `SELECT ${SELECT_FIELDS} FROM daily_nutrition_log WHERE user_id = $1 AND date = $2::date LIMIT 1`,
      [userId, date]
    );
    return c.json({ entry: normalizeRow(out.rows[0]) });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

dailyNutritionLogRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

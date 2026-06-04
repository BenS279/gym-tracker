import { query } from "../db.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { ingredientIdsAllowedForUser } from "../lib/catalog-ingredient-access.js";
import { ensureCatalogApprovalColumns } from "../lib/ensure-catalog-approval-schema.js";
import { collectIngredientIdsFromMeals } from "../lib/meal-plan-content.js";
import { jsonError } from "../lib/http.js";
import { sanitizeMealsPayload } from "../lib/meal-plan-payload.js";
import { upsertUserJson, type UserJsonTable } from "../lib/upsert.js";
import {
  appendRoadmapChangeNotes,
  diffMealPlanChanges,
  loadIngredientNames,
  type MealPlanKind,
} from "./roadmap-change-notes.js";
import { mergeMealsIntoTemplates } from "./meal-templates.js";
import type { Meal } from "./roadmap-sync.js";
import { syncRestMealsToCoachingRoadmap, syncTrainingMealsToCoachingRoadmap } from "./roadmap-sync.js";

const SYNC_BY_TABLE: Record<
  Extract<UserJsonTable, "training_day_meals" | "rest_day_meals">,
  (userId: string, meals: Meal[], devDateHeader?: string) => Promise<boolean>
> = {
  training_day_meals: syncTrainingMealsToCoachingRoadmap,
  rest_day_meals: syncRestMealsToCoachingRoadmap,
};

const KIND_BY_TABLE: Record<
  Extract<UserJsonTable, "training_day_meals" | "rest_day_meals">,
  MealPlanKind
> = {
  training_day_meals: "training",
  rest_day_meals: "rest",
};

export async function getDayMeals(
  userId: string,
  table: Extract<UserJsonTable, "training_day_meals" | "rest_day_meals">
) {
  const res = await query<{ meals_json: unknown }>(
    `SELECT meals_json FROM ${table} WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  const decoded = res.rows[0]?.meals_json;
  if (!Array.isArray(decoded)) {
    return { meals: null as Meal[] | null };
  }
  return { meals: decoded as Meal[] };
}

export async function postDayMeals(
  userId: string,
  table: Extract<UserJsonTable, "training_day_meals" | "rest_day_meals">,
  body: Record<string, unknown>,
  opts: { bypassCatalogChecks: boolean; devDateHeader?: string }
) {
  await ensureCatalogApprovalColumns();
  const meals = sanitizeMealsPayload(body.meals);
  const todayIso = effectiveTodayIso(opts.devDateHeader);
  const mealPlanKind = KIND_BY_TABLE[table];

  const prevRes = await query<{ meals_json: unknown }>(
    `SELECT meals_json FROM ${table} WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  const previous = Array.isArray(prevRes.rows[0]?.meals_json)
    ? (prevRes.rows[0].meals_json as Meal[])
    : null;

  const ingredientIds = collectIngredientIdsFromMeals(meals, previous);

  if (ingredientIds.size > 0) {
    const ids = [...ingredientIds];
    const valid = await ingredientIdsAllowedForUser(ids, userId, opts.bypassCatalogChecks);
    for (const id of ids) {
      if (!valid.has(id)) {
        jsonError(400, "Invalid ingredient selected in one or more rows.");
      }
    }
  }

  let changeLines: string[] = [];
  try {
    const nameMap = await loadIngredientNames([...ingredientIds]);
    changeLines = diffMealPlanChanges(previous, meals, nameMap, todayIso, {
      planKind: mealPlanKind,
    });
  } catch (err) {
    console.error("Meal change diff skipped:", err);
  }

  await upsertUserJson(table, userId, meals);

  if (changeLines.length > 0) {
    try {
      await appendRoadmapChangeNotes(userId, changeLines, opts.devDateHeader);
    } catch (err) {
      console.error("Roadmap change notes skipped:", err);
    }
  }

  try {
    await SYNC_BY_TABLE[table](userId, meals, opts.devDateHeader);
  } catch (err) {
    console.error("Meal roadmap macro sync skipped:", err);
  }

  try {
    await mergeMealsIntoTemplates(userId, meals);
  } catch (err) {
    console.error("Meal template merge skipped:", err);
  }

  return { meals };
}

import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { ingredientIdsAllowedForUser } from "../lib/catalog-ingredient-access.js";
import { getAuthRole, getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { getDevDateHeader, parseJsonBody } from "../lib/http.js";
import { sanitizeMealsPayload } from "../lib/meal-plan-payload.js";
import { collectIngredientIdsFromMeals } from "../lib/meal-plan-content.js";
import { upsertUserJson, type UserJsonTable } from "../lib/upsert.js";
import { effectiveTodayIso } from "../lib/dates.js";
import {
  appendRoadmapChangeNotes,
  diffMealPlanChanges,
  loadIngredientNames,
  type MealPlanKind,
} from "../services/roadmap-change-notes.js";
import { mergeMealsIntoTemplates } from "../services/meal-templates.js";
import type { Meal } from "../services/roadmap-sync.js";
import { requireMemberPlanEdit } from "../lib/member-plan-edit.js";

export function createDayMealsRoutes(config: {
  table: Extract<UserJsonTable, "training_day_meals" | "rest_day_meals">;
  syncToRoadmap: (
    userId: string,
    meals: Meal[],
    devDateHeader?: string
  ) => Promise<boolean>;
  mealPlanKind: MealPlanKind;
}): Hono {
  const routes = new Hono();

  routes.get("/", async (c) => {
    const userId = getAuthUserId(c);
    try {
      const res = await query<{ meals_json: unknown }>(
        `SELECT meals_json FROM ${config.table} WHERE user_id = $1 LIMIT 1`,
        [userId]
      );
      const decoded = res.rows[0]?.meals_json;
      if (!Array.isArray(decoded)) {
        return c.json({ meals: null });
      }
      return c.json({ meals: decoded });
    } catch (err) {
      return c.json({ error: dbErrorMessage(err) }, 500);
    }
  });

  routes.post("/", async (c) => {
    try {
      const userId = await requireMemberPlanEdit(c);
      const body = await parseJsonBody(c);
      const meals = sanitizeMealsPayload(body.meals);
      const devDateHeader = getDevDateHeader(c);
      const todayIso = effectiveTodayIso(devDateHeader);

      const prevRes = await query<{ meals_json: unknown }>(
        `SELECT meals_json FROM ${config.table} WHERE user_id = $1 LIMIT 1`,
        [userId]
      );
      const previous = Array.isArray(prevRes.rows[0]?.meals_json)
        ? (prevRes.rows[0].meals_json as Meal[])
        : null;

      const ingredientIds = collectIngredientIdsFromMeals(meals, previous);

      if (ingredientIds.size > 0) {
        const ids = [...ingredientIds];
        const valid = await ingredientIdsAllowedForUser(
          ids,
          userId,
          getAuthRole(c) === "admin"
        );
        for (const id of ids) {
          if (!valid.has(id)) {
            return c.json(
              { error: "Invalid ingredient selected in one or more rows." },
              400
            );
          }
        }
      }

      const nameMap = await loadIngredientNames([...ingredientIds]);
      const changeLines = diffMealPlanChanges(previous, meals, nameMap, todayIso, {
        planKind: config.mealPlanKind,
      });
      if (changeLines.length > 0) {
        await appendRoadmapChangeNotes(userId, changeLines, devDateHeader);
      }

      await upsertUserJson(config.table, userId, meals);
      await config.syncToRoadmap(userId, meals, devDateHeader);
      await mergeMealsIntoTemplates(userId, meals);
      return c.json({ meals });
    } catch (err) {
      if (err instanceof Error && err.name === "HTTPException") {
        throw err;
      }
      return c.json({ error: dbErrorMessage(err) }, 500);
    }
  });

  routes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));
  return routes;
}

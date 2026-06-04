import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthRole, getAuthUserId } from "../middleware/auth.js";
import { getDevDateHeader, parseJsonBody } from "../lib/http.js";
import { getDayMeals, postDayMeals } from "../services/day-meals-crud.js";
import { syncRestMealsToCoachingRoadmap, syncTrainingMealsToCoachingRoadmap } from "../services/roadmap-sync.js";
import { requireMemberPlanEdit } from "../lib/member-plan-edit.js";
import type { UserJsonTable } from "../lib/upsert.js";

export function createDayMealsRoutes(config: {
  table: Extract<UserJsonTable, "training_day_meals" | "rest_day_meals">;
  syncToRoadmap: typeof syncTrainingMealsToCoachingRoadmap;
  mealPlanKind: "training" | "rest";
}): Hono {
  const routes = new Hono();

  routes.get("/", async (c) => {
    const userId = getAuthUserId(c);
    try {
      const payload = await getDayMeals(userId, config.table);
      return c.json(payload);
    } catch (err) {
      return c.json({ error: dbErrorMessage(err) }, 500);
    }
  });

  routes.post("/", async (c) => {
    try {
      const userId = await requireMemberPlanEdit(c);
      const body = await parseJsonBody(c);
      const payload = await postDayMeals(userId, config.table, body, {
        bypassCatalogChecks: getAuthRole(c) === "admin",
        devDateHeader: getDevDateHeader(c),
      });
      return c.json(payload);
    } catch (err) {
      if (err instanceof Error && err.name === "HTTPException") throw err;
      return c.json({ error: dbErrorMessage(err) }, 500);
    }
  });

  routes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));
  return routes;
}

// Re-export for training/rest route files
export { syncTrainingMealsToCoachingRoadmap, syncRestMealsToCoachingRoadmap };

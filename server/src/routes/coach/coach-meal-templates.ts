import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { coachPortalAuthMiddleware, getCoachUserId } from "../../middleware/coach-auth.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { loadMealTemplates, upsertMealTemplate } from "../../services/meal-templates.js";
import {
  loadNutritionDayTemplates,
  upsertNutritionDayTemplate,
} from "../../services/nutrition-day-templates.js";
import type { Meal } from "../../services/roadmap-sync.js";

export const coachMealTemplatesRoutes = new Hono();

coachMealTemplatesRoutes.use("*", coachPortalAuthMiddleware);

coachMealTemplatesRoutes.get("/meal-templates", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const templates = await loadMealTemplates(coachId);
    return c.json({ templates });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachMealTemplatesRoutes.post("/meal-templates", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const body = await parseJsonBody(c);
    const meal = body.meal;
    if (!meal || typeof meal !== "object" || Array.isArray(meal)) {
      jsonError(400, "meal object is required.");
    }
    const name = body.name != null ? String(body.name) : undefined;
    const template = await upsertMealTemplate(coachId, meal as Meal, { name });
    return c.json({ template });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachMealTemplatesRoutes.get("/nutrition-day-templates", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const templates = await loadNutritionDayTemplates(coachId);
    return c.json({ templates });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachMealTemplatesRoutes.post("/nutrition-day-templates", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const body = await parseJsonBody(c);
    const template = await upsertNutritionDayTemplate(coachId, body);
    return c.json({ template });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

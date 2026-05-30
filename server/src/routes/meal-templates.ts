import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { loadMealTemplates } from "../services/meal-templates.js";

export const mealTemplatesRoutes = new Hono();

mealTemplatesRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const templates = await loadMealTemplates(userId);
    return c.json({ templates });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

mealTemplatesRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

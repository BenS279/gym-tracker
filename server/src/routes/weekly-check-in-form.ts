import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { rethrowHttpException } from "../lib/http.js";
import { getWeeklyFormForUser } from "../services/check-in-form-templates.js";

export const weeklyCheckInFormRoutes = new Hono();

weeklyCheckInFormRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    return c.json(await getWeeklyFormForUser(userId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

weeklyCheckInFormRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

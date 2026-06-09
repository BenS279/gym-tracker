import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { coachPortalAuthMiddleware } from "../../middleware/coach-auth.js";
import {
  getSharedFormTemplates,
  saveSharedDailyForm,
  saveSharedWeeklyForm,
} from "../../services/check-in-form-templates.js";

export const coachFormsRoutes = new Hono();

coachFormsRoutes.use("*", coachPortalAuthMiddleware);

coachFormsRoutes.get("/", async (c) => {
  try {
    const templates = await getSharedFormTemplates();
    return c.json({
      daily: { fields: templates.dailyFields },
      weekly: { fields: templates.weeklyFields },
      updatedAt: templates.updatedAt,
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachFormsRoutes.post("/daily", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const result = await saveSharedDailyForm(body);
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachFormsRoutes.post("/weekly", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const result = await saveSharedWeeklyForm(body);
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});


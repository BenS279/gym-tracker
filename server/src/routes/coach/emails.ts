import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { coachPortalAuthMiddleware, getCoachUserId } from "../../middleware/coach-auth.js";
import {
  getCoachEmailSettingsPayload,
  saveCoachEmailSettings,
} from "../../services/coach-email-settings.js";

export const coachEmailsRoutes = new Hono();

coachEmailsRoutes.use("*", coachPortalAuthMiddleware);

coachEmailsRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const payload = await getCoachEmailSettingsPayload(coachId);
    return c.json(payload);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachEmailsRoutes.put("/", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const body = await parseJsonBody(c);
    const settings = await saveCoachEmailSettings(coachId, body.settings ?? body);
    const payload = await getCoachEmailSettingsPayload(coachId);
    return c.json({ ...payload, settings });
  } catch (err) {
    rethrowHttpException(err);
    if (err instanceof Error && err.message.includes("not set up")) {
      return c.json({ error: err.message }, 503);
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { coachPortalAuthMiddleware, getCoachUserId } from "../../middleware/coach-auth.js";
import {
  getCoachClientAppConfig,
  saveCoachClientAppConfig,
} from "../../services/coach-client-app-config.js";

export const coachClientAppRoutes = new Hono();

coachClientAppRoutes.use("*", coachPortalAuthMiddleware);

coachClientAppRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const config = await getCoachClientAppConfig(coachId);
    return c.json({ config });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachClientAppRoutes.put("/", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const body = await parseJsonBody(c);
    const config = await saveCoachClientAppConfig(coachId, body.config ?? body);
    return c.json({ config });
  } catch (err) {
    rethrowHttpException(err);
    if (err instanceof Error && err.message.includes("not set up")) {
      return c.json({ error: err.message }, 503);
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

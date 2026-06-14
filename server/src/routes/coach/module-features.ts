import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { coachPortalAuthMiddleware, getCoachUserId } from "../../middleware/coach-auth.js";
import { createCoachChallenge, listCoachChallenges } from "../../services/coach-challenges.js";
import { getCoachResources, saveCoachResources } from "../../services/coach-resources.js";

export const coachModuleFeaturesRoutes = new Hono();

coachModuleFeaturesRoutes.use("*", coachPortalAuthMiddleware);

coachModuleFeaturesRoutes.get("/resources", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const resources = await getCoachResources(coachId);
    return c.json({ resources });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachModuleFeaturesRoutes.post("/resources", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const body = await parseJsonBody(c);
    const resources = await saveCoachResources(coachId, body.resources);
    return c.json({ resources });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachModuleFeaturesRoutes.get("/challenges", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    return c.json(await listCoachChallenges(coachId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachModuleFeaturesRoutes.post("/challenges", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const body = await parseJsonBody(c);
    const created = await createCoachChallenge(coachId, body);
    return c.json(created, 201);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

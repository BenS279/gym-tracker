import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { coachChallengesTableExists, coachResourcesTableExists } from "../../lib/db-schema.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { coachPortalAuthMiddleware, getCoachUserId } from "../../middleware/coach-auth.js";
import {
  createCoachChallenge,
  deleteCoachChallenge,
  listCoachChallenges,
  updateCoachChallenge,
} from "../../services/coach-challenges.js";
import { getCoachResources, saveCoachResources } from "../../services/coach-resources.js";

export const coachModuleFeaturesRoutes = new Hono();

coachModuleFeaturesRoutes.use("*", coachPortalAuthMiddleware);

async function assertModuleFeaturesTables(): Promise<void> {
  const [challenges, resources] = await Promise.all([
    coachChallengesTableExists(),
    coachResourcesTableExists(),
  ]);
  if (!challenges || !resources) {
    jsonError(
      503,
      "Module features are not set up yet. Run: cd server && npm run db:migrate (036_client_module_features.sql)"
    );
  }
}

coachModuleFeaturesRoutes.get("/resources", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    await assertModuleFeaturesTables();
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
    await assertModuleFeaturesTables();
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
    await assertModuleFeaturesTables();
    return c.json(await listCoachChallenges(coachId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachModuleFeaturesRoutes.post("/challenges", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    await assertModuleFeaturesTables();
    const body = await parseJsonBody(c);
    const created = await createCoachChallenge(coachId, body);
    return c.json(created, 201);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachModuleFeaturesRoutes.patch("/challenges/:challengeId", async (c) => {
  const coachId = getCoachUserId(c);
  const challengeId = Math.trunc(Number(c.req.param("challengeId")));
  if (!Number.isFinite(challengeId) || challengeId <= 0) {
    jsonError(400, "Invalid challenge id.");
  }
  try {
    await assertModuleFeaturesTables();
    const body = await parseJsonBody(c);
    return c.json(await updateCoachChallenge(coachId, challengeId, body));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachModuleFeaturesRoutes.delete("/challenges/:challengeId", async (c) => {
  const coachId = getCoachUserId(c);
  const challengeId = Math.trunc(Number(c.req.param("challengeId")));
  if (!Number.isFinite(challengeId) || challengeId <= 0) {
    jsonError(400, "Invalid challenge id.");
  }
  try {
    await assertModuleFeaturesTables();
    return c.json(await deleteCoachChallenge(coachId, challengeId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { coachChallengesTableExists } from "../lib/db-schema.js";
import { getAuthUserId } from "../middleware/auth.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import {
  enrollClientInChallenge,
  listClientChallenges,
  unenrollClientFromChallenge,
} from "../services/coach-challenges.js";

export const challengesRoutes = new Hono();

async function assertChallengesReady(): Promise<void> {
  if (!(await coachChallengesTableExists())) {
    jsonError(
      503,
      "Challenges are not set up yet. Run: cd server && npm run db:migrate (036_client_module_features.sql)"
    );
  }
}

challengesRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    await assertChallengesReady();
    return c.json(await listClientChallenges(userId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

challengesRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  let challengeId = 0;
  try {
    const body = await parseJsonBody(c);
    if (body.challengeId != null) {
      challengeId = Math.trunc(Number(body.challengeId));
    }
  } catch {
    /* query param fallback */
  }
  if (!challengeId) {
    const rawId = c.req.query("challengeId");
    challengeId = rawId != null ? Math.trunc(Number(rawId)) : 0;
  }
  if (!Number.isFinite(challengeId) || challengeId <= 0) {
    jsonError(400, "Missing or invalid challengeId.");
  }
  try {
    await assertChallengesReady();
    return c.json(await enrollClientInChallenge(userId, challengeId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

challengesRoutes.delete("/", async (c) => {
  const userId = getAuthUserId(c);
  let challengeId = 0;
  try {
    const body = await parseJsonBody(c);
    if (body.challengeId != null) {
      challengeId = Math.trunc(Number(body.challengeId));
    }
  } catch {
    /* query param fallback */
  }
  if (!challengeId) {
    const rawId = c.req.query("challengeId");
    challengeId = rawId != null ? Math.trunc(Number(rawId)) : 0;
  }
  if (!Number.isFinite(challengeId) || challengeId <= 0) {
    jsonError(400, "Missing or invalid challengeId.");
  }
  try {
    await assertChallengesReady();
    return c.json(await unenrollClientFromChallenge(userId, challengeId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

challengesRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

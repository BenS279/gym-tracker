import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { jsonError, rethrowHttpException } from "../lib/http.js";
import { enrollClientInChallenge, listClientChallenges } from "../services/coach-challenges.js";

export const challengesRoutes = new Hono();

challengesRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    return c.json(await listClientChallenges(userId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

challengesRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  const rawId = c.req.query("challengeId");
  const challengeId = rawId != null ? Math.trunc(Number(rawId)) : 0;
  if (!Number.isFinite(challengeId) || challengeId <= 0) {
    jsonError(400, "Missing or invalid challengeId.");
  }
  try {
    return c.json(await enrollClientInChallenge(userId, challengeId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

challengesRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

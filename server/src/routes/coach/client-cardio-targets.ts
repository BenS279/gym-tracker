import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { query } from "../../db.js";
import { rethrowHttpException } from "../../lib/http.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";

function defaultTargets() {
  return { stepsTarget: 10000, cardioCalories: 200, cardioSessions: 4 };
}

function sanitizeTargets(body: Record<string, unknown>) {
  const defaults = defaultTargets();
  return {
    stepsTarget: Math.trunc(Number(body.stepsTarget ?? defaults.stepsTarget) || defaults.stepsTarget),
    cardioCalories: Math.trunc(
      Number(body.cardioCalories ?? defaults.cardioCalories) || defaults.cardioCalories
    ),
    cardioSessions: Math.trunc(
      Number(body.cardioSessions ?? defaults.cardioSessions) || defaults.cardioSessions
    ),
  };
}

export const clientCardioTargetsRoutes = new Hono();

clientCardioTargetsRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const res = await query<{ targets_json: unknown }>(
      "SELECT targets_json FROM cardio_targets WHERE user_id = $1 LIMIT 1",
      [clientId]
    );
    const decoded = res.rows[0]?.targets_json;
    if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) {
      return c.json({ targets: defaultTargets() });
    }
    return c.json({ targets: sanitizeTargets(decoded as Record<string, unknown>) });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

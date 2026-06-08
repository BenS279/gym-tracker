import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { query } from "../../db.js";
import { getDevDateHeader, jsonError, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { upsertUserJson } from "../../lib/upsert.js";
import { effectiveTodayIso } from "../../lib/dates.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";
import {
  appendRoadmapChangeNotes,
  diffCardioTargetChanges,
  type CardioTargets,
} from "../../services/roadmap-change-notes.js";
import { syncCardioTargetsToCoachingRoadmap } from "../../services/roadmap-sync.js";

function defaultTargets() {
  return { stepsTarget: 10000, cardioCalories: 200, cardioSessions: 4 };
}

function sanitizeTargets(body: Record<string, unknown>) {
  const defaults = defaultTargets();
  const steps = body.stepsTarget ?? defaults.stepsTarget;
  const calories = body.cardioCalories ?? defaults.cardioCalories;
  const sessions = body.cardioSessions ?? defaults.cardioSessions;

  if (!Number.isFinite(Number(steps)) || Math.trunc(Number(steps)) < 0) {
    jsonError(400, "stepsTarget must be >= 0.");
  }
  if (!Number.isFinite(Number(calories)) || Math.trunc(Number(calories)) < 0) {
    jsonError(400, "cardioCalories must be >= 0.");
  }
  if (!Number.isFinite(Number(sessions)) || Math.trunc(Number(sessions)) < 0) {
    jsonError(400, "cardioSessions must be >= 0.");
  }

  return {
    stepsTarget: Math.trunc(Number(steps)),
    cardioCalories: Math.trunc(Number(calories)),
    cardioSessions: Math.trunc(Number(sessions)),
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

clientCardioTargetsRoutes.post("/", async (c) => {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const body = await parseJsonBody(c);
    const targets = sanitizeTargets(body);
    const devDateHeader = getDevDateHeader(c);
    const todayIso = effectiveTodayIso(devDateHeader);

    const prevRes = await query<{ targets_json: unknown }>(
      "SELECT targets_json FROM cardio_targets WHERE user_id = $1 LIMIT 1",
      [clientId]
    );
    const rawPrev = prevRes.rows[0]?.targets_json;
    const previous: CardioTargets | null =
      rawPrev && typeof rawPrev === "object" && !Array.isArray(rawPrev)
        ? sanitizeTargets(rawPrev as Record<string, unknown>)
        : null;

    const changeLines = diffCardioTargetChanges(previous, targets, todayIso);
    if (changeLines.length > 0) {
      await appendRoadmapChangeNotes(clientId, changeLines, devDateHeader);
    }

    await upsertUserJson("cardio_targets", clientId, targets);
    await syncCardioTargetsToCoachingRoadmap(clientId, targets, devDateHeader);
    return c.json({ targets });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

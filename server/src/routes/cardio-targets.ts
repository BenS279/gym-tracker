import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { getDevDateHeader, jsonError, parseJsonBody } from "../lib/http.js";
import { upsertUserJson } from "../lib/upsert.js";
import { effectiveTodayIso } from "../lib/dates.js";
import {
  appendRoadmapChangeNotes,
  diffCardioTargetChanges,
  type CardioTargets,
} from "../services/roadmap-change-notes.js";
import { syncCardioTargetsToCoachingRoadmap } from "../services/roadmap-sync.js";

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

export const cardioTargetsRoutes = new Hono();

cardioTargetsRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const res = await query<{ targets_json: unknown }>(
      "SELECT targets_json FROM cardio_targets WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    const decoded = res.rows[0]?.targets_json;
    if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) {
      return c.json({ targets: defaultTargets() });
    }
    return c.json({ targets: sanitizeTargets(decoded as Record<string, unknown>) });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

cardioTargetsRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const targets = sanitizeTargets(body);
    const devDateHeader = getDevDateHeader(c);
    const todayIso = effectiveTodayIso(devDateHeader);

    const prevRes = await query<{ targets_json: unknown }>(
      "SELECT targets_json FROM cardio_targets WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    const rawPrev = prevRes.rows[0]?.targets_json;
    const previous: CardioTargets | null =
      rawPrev && typeof rawPrev === "object" && !Array.isArray(rawPrev)
        ? sanitizeTargets(rawPrev as Record<string, unknown>)
        : null;

    const changeLines = diffCardioTargetChanges(previous, targets, todayIso);
    if (changeLines.length > 0) {
      await appendRoadmapChangeNotes(userId, changeLines, devDateHeader);
    }

    await upsertUserJson("cardio_targets", userId, targets);
    await syncCardioTargetsToCoachingRoadmap(userId, targets, devDateHeader);
    return c.json({ targets });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

cardioTargetsRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

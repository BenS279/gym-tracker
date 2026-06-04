import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { isValidDateIso, mondayOnOrBefore } from "../lib/dates.js";
import { normalizePlanChangesApplyTo } from "../lib/plan-changes-week.js";
import { jsonError, parseJsonBody } from "../lib/http.js";
import { upsertUserJson } from "../lib/upsert.js";
import { reconcileRoadmapMealSnapshots } from "../services/roadmap-snapshots.js";
import { requireMemberPlanEdit } from "../lib/member-plan-edit.js";

function defaultRoadmap() {
  return {
    startDate: mondayOnOrBefore(new Date().toISOString().slice(0, 10)),
    weekCount: 52,
    weeks: {} as Record<string, unknown>,
    planChangesApplyTo: "current_week",
  };
}

function sanitizeMacroTotals(item: unknown) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return null;
  }
  const row = item as Record<string, unknown>;
  const keys = ["calories", "protein", "carbs", "fat"] as const;
  const out: Record<string, number> = {};
  for (const key of keys) {
    if (row[key] == null || !Number.isFinite(Number(row[key]))) {
      return null;
    }
    const n = Number(row[key]);
    if (n < 0) return null;
    out[key] = Math.round(n * 100) / 100;
  }
  return out;
}

function sanitizeTargetsSnapshot(item: unknown) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return null;
  }
  const row = item as Record<string, unknown>;
  const capturedAt = String(row.capturedAt ?? "").trim();
  if (!capturedAt || !isValidDateIso(capturedAt)) {
    return null;
  }
  const keys = ["stepsTarget", "cardioCalories", "cardioSessions"] as const;
  const out: Record<string, number | string> = { capturedAt };
  for (const key of keys) {
    if (row[key] == null || !Number.isFinite(Number(row[key]))) {
      return null;
    }
    const n = Math.trunc(Number(row[key]));
    if (n < 0) return null;
    out[key] = n;
  }
  const updatedAt = String(row.updatedAt ?? "").trim();
  if (updatedAt && isValidDateIso(updatedAt)) {
    out.updatedAt = updatedAt;
  }
  return out;
}

function sanitizeMealSnapshot(item: unknown) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return null;
  }
  const row = item as Record<string, unknown>;
  const capturedAt = String(row.capturedAt ?? "").trim();
  if (!capturedAt || !isValidDateIso(capturedAt)) {
    return null;
  }
  const training = sanitizeMacroTotals(row.training);
  const rest = sanitizeMacroTotals(row.rest);
  if (!training && !rest) return null;
  const out: Record<string, unknown> = {
    capturedAt,
    training: training ?? null,
    rest: rest ?? null,
  };
  const updatedAt = String(row.updatedAt ?? "").trim();
  if (updatedAt && isValidDateIso(updatedAt)) {
    out.updatedAt = updatedAt;
  }
  return out;
}

function sanitizeWeekEntry(item: Record<string, unknown>) {
  const phase = item.phase === "muscle_gain" ? "muscle_gain" : "fat_loss";
  let trainingDays =
    item.trainingDays != null && Number.isFinite(Number(item.trainingDays))
      ? Math.trunc(Number(item.trainingDays))
      : 5;
  if (trainingDays < 0) trainingDays = 0;
  if (trainingDays > 7) trainingDays = 7;
  const notes =
    item.notes != null ? String(item.notes).trim().slice(0, 500) : "";

  const out: Record<string, unknown> = { phase, trainingDays, notes };
  const mealSnapshot = sanitizeMealSnapshot(item.mealSnapshot);
  if (mealSnapshot) out.mealSnapshot = mealSnapshot;
  const targetsSnapshot = sanitizeTargetsSnapshot(item.targetsSnapshot);
  if (targetsSnapshot) out.targetsSnapshot = targetsSnapshot;
  return out;
}

function sanitizeRoadmap(body: Record<string, unknown>) {
  let startDate = String(body.startDate ?? "").trim();
  if (!startDate || !isValidDateIso(startDate)) {
    jsonError(400, "startDate must be YYYY-MM-DD.");
  }
  startDate = mondayOnOrBefore(startDate);

  let weekCount =
    body.weekCount != null && Number.isFinite(Number(body.weekCount))
      ? Math.trunc(Number(body.weekCount))
      : 52;
  if (weekCount < 4) weekCount = 4;
  if (weekCount > 104) weekCount = 104;

  const weeksIn = body.weeks;
  if (weeksIn != null && (typeof weeksIn !== "object" || Array.isArray(weeksIn))) {
    jsonError(400, "weeks must be an object.");
  }

  const weeks: Record<string, unknown> = {};
  if (weeksIn && typeof weeksIn === "object") {
    for (const [key, item] of Object.entries(weeksIn as Record<string, unknown>)) {
      const weekStart = String(key).trim();
      if (!isValidDateIso(weekStart)) continue;
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      weeks[weekStart] = sanitizeWeekEntry(item as Record<string, unknown>);
    }
  }

  return {
    startDate,
    weekCount,
    weeks,
    planChangesApplyTo: normalizePlanChangesApplyTo(body.planChangesApplyTo),
  };
}

export const coachingRoadmapRoutes = new Hono();

coachingRoadmapRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const res = await query<{ roadmap_json: unknown }>(
      "SELECT roadmap_json FROM coaching_roadmap WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    const decoded = res.rows[0]?.roadmap_json;
    if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) {
      return c.json({ roadmap: defaultRoadmap() });
    }
    const reconciled = await reconcileRoadmapMealSnapshots(
      userId,
      decoded as Record<string, unknown>
    );
    return c.json({
      roadmap: sanitizeRoadmap(reconciled),
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachingRoadmapRoutes.post("/", async (c) => {
  try {
    const userId = await requireMemberPlanEdit(c);
    const body = await parseJsonBody(c);
    const roadmap = sanitizeRoadmap(body);
    await upsertUserJson("coaching_roadmap", userId, roadmap);
    return c.json({ roadmap });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachingRoadmapRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

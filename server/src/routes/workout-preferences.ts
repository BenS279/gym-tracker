import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { jsonError, parseJsonBody } from "../lib/http.js";
import {
  ensurePreferencesRow,
  normalizeBodyweightUnit,
  type BodyweightUnit,
  type WeightUnit,
} from "../lib/workout.js";

export const workoutPreferencesRoutes = new Hono();

function normalizeWeightUnit(value: unknown): WeightUnit {
  return value === "lbs" ? "lbs" : "kg";
}

workoutPreferencesRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    await ensurePreferencesRow(userId);
    const res = await query<{
      weightUnit: string;
      bodyweightUnit: string;
      activeProgramId: number | null;
      defaultRestSeconds: number;
    }>(
      `SELECT weight_unit AS "weightUnit", bodyweight_unit AS "bodyweightUnit",
              active_program_id AS "activeProgramId",
              default_rest_seconds AS "defaultRestSeconds"
       FROM workout_preferences WHERE user_id = $1`,
      [userId]
    );
    const row = res.rows[0];
    let activeProgram = null;
    if (row?.activeProgramId) {
      const prog = await query<{ id: number; name: string }>(
        `SELECT wp.id, wp.name
         FROM workout_programs wp
         WHERE wp.id = $1 AND wp.user_id = $2`,
        [row.activeProgramId, userId]
      );
      activeProgram = prog.rows[0] ?? null;
    }
    return c.json({
      preferences: {
        weightUnit: normalizeWeightUnit(row?.weightUnit),
        bodyweightUnit: normalizeBodyweightUnit(row?.bodyweightUnit),
        activeProgramId: row?.activeProgramId ?? null,
        defaultRestSeconds: row?.defaultRestSeconds ?? 90,
      },
      activeProgram,
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutPreferencesRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    await ensurePreferencesRow(userId);

    const defaultRestSeconds =
      body.defaultRestSeconds != null && !Number.isNaN(Number(body.defaultRestSeconds))
        ? Math.max(0, Math.trunc(Number(body.defaultRestSeconds)))
        : undefined;
    let activeProgramId: number | null | undefined =
      body.activeProgramId != null && !Number.isNaN(Number(body.activeProgramId))
        ? Math.trunc(Number(body.activeProgramId))
        : undefined;

    if (activeProgramId != null && activeProgramId > 0) {
      const prog = await query(
        `SELECT id FROM workout_programs WHERE id = $1 AND user_id = $2`,
        [activeProgramId, userId]
      );
      if (!prog.rows[0]) jsonError(400, "Invalid active program.");
      await query(`UPDATE workout_programs SET is_active = FALSE WHERE user_id = $1`, [userId]);
      await query(
        `UPDATE workout_programs SET is_active = TRUE WHERE id = $1 AND user_id = $2`,
        [activeProgramId, userId]
      );
    } else if (activeProgramId === 0) {
      activeProgramId = null;
      await query(`UPDATE workout_programs SET is_active = FALSE WHERE user_id = $1`, [userId]);
    }

    const updates: string[] = [];
    const params: unknown[] = [userId];
    let idx = 2;

    if (body.weightUnit != null) {
      updates.push(`weight_unit = $${idx}`);
      params.push(normalizeWeightUnit(body.weightUnit));
      idx++;
    }

    if (body.bodyweightUnit != null) {
      updates.push(`bodyweight_unit = $${idx}`);
      params.push(normalizeBodyweightUnit(body.bodyweightUnit));
      idx++;
    }

    if (defaultRestSeconds !== undefined) {
      updates.push(`default_rest_seconds = $${idx}`);
      params.push(defaultRestSeconds);
      idx++;
    }

    if (activeProgramId !== undefined) {
      updates.push(`active_program_id = $${idx}`);
      params.push(activeProgramId);
      idx++;
    }

    if (updates.length === 0) {
      return c.json({ error: "No preferences to update." }, 400);
    }

    await query(
      `UPDATE workout_preferences SET ${updates.join(", ")} WHERE user_id = $1`,
      params
    );

    return c.json({ ok: true });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutPreferencesRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

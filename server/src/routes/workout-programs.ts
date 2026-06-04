import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthRole, getAuthUserId } from "../middleware/auth.js";
import { query, getPool } from "../db.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { exerciseIdsAllowedForUser } from "../lib/exercise-catalog-access.js";
import { getDevDateHeader, jsonError, parseJsonBody } from "../lib/http.js";
import {
  appendRoadmapChangeNotes,
  buildWorkoutSnapFromSaveBody,
  diffWorkoutProgramChanges,
  fetchWorkoutProgramSnapshot,
  programHasWorkoutContent,
} from "../services/roadmap-change-notes.js";
import { ensurePreferencesRow } from "../lib/workout.js";
import { requireMemberPlanEdit } from "../lib/member-plan-edit.js";

type DayType = "workout" | "rest";

interface PrescribedSetInput {
  setNumber: number;
  repMin: number;
  repMax: number;
}

interface DayExerciseInput {
  id?: number;
  exerciseId: number;
  restSeconds?: number;
  sortOrder?: number;
  notesTemplate?: string;
  sets?: PrescribedSetInput[];
}

interface ProgramDayInput {
  id?: number;
  name: string;
  dayType?: DayType;
  sortOrder?: number;
  exercises?: DayExerciseInput[];
}

async function fetchProgramList(userId: string) {
  const res = await query<{
    id: number;
    name: string;
    description: string | null;
    isActive: boolean;
    dayCount: string;
  }>(
    `SELECT wp.id, wp.name, wp.description, wp.is_active AS "isActive",
            (SELECT COUNT(*)::text FROM program_days pd WHERE pd.program_id = wp.id) AS "dayCount"
     FROM workout_programs wp
     WHERE wp.user_id = $1
     ORDER BY wp.is_active DESC, wp.name`,
    [userId]
  );
  return res.rows.map((r) => ({ ...r, dayCount: Number(r.dayCount) }));
}

async function fetchProgramMeta(userId: string, programId: number) {
  const res = await query<{
    id: number;
    name: string;
    description: string | null;
    isActive: boolean;
  }>(
    `SELECT wp.id, wp.name, wp.description, wp.is_active AS "isActive"
     FROM workout_programs wp
     WHERE wp.id = $1 AND wp.user_id = $2`,
    [programId, userId]
  );
  return res.rows[0] ?? null;
}

async function fetchProgramDays(programId: number) {
  const res = await query<{
    id: number;
    name: string;
    dayType: DayType;
    sortOrder: number;
  }>(
    `SELECT id, name, day_type AS "dayType", sort_order AS "sortOrder"
     FROM program_days WHERE program_id = $1 ORDER BY sort_order, id`,
    [programId]
  );
  return res.rows;
}

async function fetchDayDetail(userId: string, programId: number, dayId: number) {
  const dayRes = await query<{
    id: number;
    name: string;
    dayType: DayType;
    sortOrder: number;
  }>(
    `SELECT pd.id, pd.name, pd.day_type AS "dayType", pd.sort_order AS "sortOrder"
     FROM program_days pd
     JOIN workout_programs wp ON wp.id = pd.program_id
     WHERE pd.id = $1 AND pd.program_id = $2 AND wp.user_id = $3`,
    [dayId, programId, userId]
  );
  const day = dayRes.rows[0];
  if (!day) return null;

  if (day.dayType === "rest") {
    return { ...day, exercises: [] };
  }

  const exRes = await query<{
    id: number;
    exerciseId: number;
    exerciseName: string;
    muscleGroup: string;
    restSeconds: number;
    sortOrder: number;
    notesTemplate: string | null;
  }>(
    `SELECT pde.id, pde.exercise_id AS "exerciseId", e.name AS "exerciseName",
            e.muscle_group AS "muscleGroup", pde.rest_seconds AS "restSeconds",
            pde.sort_order AS "sortOrder", pde.notes_template AS "notesTemplate"
     FROM program_day_exercises pde
     JOIN exercise_catalog e ON e.id = pde.exercise_id
     WHERE pde.program_day_id = $1
     ORDER BY pde.sort_order, pde.id`,
    [dayId]
  );

  const exercises = [];
  for (const ex of exRes.rows) {
    const setsRes = await query<{
      id: number;
      setNumber: number;
      repMin: number;
      repMax: number;
    }>(
      `SELECT id, set_number AS "setNumber", rep_min AS "repMin", rep_max AS "repMax"
       FROM prescribed_sets WHERE program_day_exercise_id = $1 ORDER BY set_number`,
      [ex.id]
    );
    exercises.push({ ...ex, sets: setsRes.rows });
  }

  return { ...day, exercises };
}

async function saveProgram(userId: string, body: Record<string, unknown>, isAdmin: boolean) {
  const name = String(body.name ?? "").trim();
  if (!name) jsonError(400, "name is required.");
  const description = body.description != null ? String(body.description).slice(0, 500) : null;
  const isActive = body.isActive === true;
  const days = Array.isArray(body.days) ? (body.days as ProgramDayInput[]) : [];
  let programId = body.id != null ? Math.trunc(Number(body.id)) : 0;

  const exerciseIds = days.flatMap((d) =>
    d.dayType === "rest" || !Array.isArray(d.exercises)
      ? []
      : d.exercises
          .map((ex) => Math.trunc(Number(ex?.exerciseId)))
          .filter((id) => Number.isFinite(id) && id > 0)
  );
  const allowedExerciseIds = await exerciseIdsAllowedForUser(
    [...new Set(exerciseIds)],
    userId,
    isAdmin
  );
  for (const id of exerciseIds) {
    if (!allowedExerciseIds.has(id)) {
      jsonError(400, "One or more exercises are not available. Search the database or submit missing exercises.");
    }
  }

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    if (programId > 0) {
      const upd = await client.query(
        `UPDATE workout_programs SET name = $3, description = $4
         WHERE id = $1 AND user_id = $2`,
        [programId, userId, name.slice(0, 120), description]
      );
      if (upd.rowCount === 0) jsonError(404, "Program not found.");
      await client.query(`DELETE FROM program_days WHERE program_id = $1`, [programId]);
    } else {
      const ins = await client.query<{ id: number }>(
        `INSERT INTO workout_programs (user_id, name, description, is_active)
         VALUES ($1, $2, $3, FALSE) RETURNING id`,
        [userId, name.slice(0, 120), description]
      );
      programId = ins.rows[0]!.id;
    }

    if (isActive) {
      await client.query(
        `UPDATE workout_programs SET is_active = FALSE WHERE user_id = $1`,
        [userId]
      );
      await client.query(
        `UPDATE workout_programs SET is_active = TRUE WHERE id = $1 AND user_id = $2`,
        [programId, userId]
      );
      await ensurePreferencesRow(userId);
      await client.query(
        `UPDATE workout_preferences SET active_program_id = $2 WHERE user_id = $1`,
        [userId, programId]
      );
    }

    for (let di = 0; di < days.length; di++) {
      const d = days[di];
      const dayName = String(d?.name ?? `Day ${di + 1}`).trim().slice(0, 120);
      const dayType: DayType = d?.dayType === "rest" ? "rest" : "workout";
      const sortOrder = Number.isFinite(Number(d?.sortOrder)) ? Math.trunc(Number(d.sortOrder)) : di;

      const dayIns = await client.query<{ id: number }>(
        `INSERT INTO program_days (program_id, name, day_type, sort_order)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [programId, dayName, dayType, sortOrder]
      );
      const dayId = dayIns.rows[0]!.id;

      if (dayType === "rest" || !Array.isArray(d.exercises)) continue;

      for (let ei = 0; ei < d.exercises.length; ei++) {
        const ex = d.exercises[ei];
        const exerciseId = Math.trunc(Number(ex?.exerciseId));
        if (!Number.isFinite(exerciseId) || exerciseId <= 0) continue;
        const restSeconds = Number.isFinite(Number(ex?.restSeconds))
          ? Math.max(0, Math.trunc(Number(ex.restSeconds)))
          : 90;
        const exSort = Number.isFinite(Number(ex?.sortOrder)) ? Math.trunc(Number(ex.sortOrder)) : ei;
        const notesTemplate =
          ex?.notesTemplate != null ? String(ex.notesTemplate).slice(0, 500) : null;

        const exIns = await client.query<{ id: number }>(
          `INSERT INTO program_day_exercises
             (program_day_id, exercise_id, rest_seconds, sort_order, notes_template)
           VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [dayId, exerciseId, restSeconds, exSort, notesTemplate]
        );
        const pdeId = exIns.rows[0]!.id;
        const sets = Array.isArray(ex.sets) ? ex.sets : [{ setNumber: 1, repMin: 8, repMax: 12 }];
        for (const s of sets) {
          const setNumber = Math.trunc(Number(s?.setNumber) || 1);
          const repMin = Math.trunc(Number(s?.repMin) || 8);
          const repMax = Math.max(repMin, Math.trunc(Number(s?.repMax) || repMin));
          await client.query(
            `INSERT INTO prescribed_sets (program_day_exercise_id, set_number, rep_min, rep_max)
             VALUES ($1, $2, $3, $4)`,
            [pdeId, setNumber, repMin, repMax]
          );
        }
      }
    }

    await client.query("COMMIT");
    return programId;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export const workoutProgramsRoutes = new Hono();

workoutProgramsRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const id = Math.trunc(Number(c.req.query("id") || 0));
    if (id > 0) {
      const program = await fetchProgramMeta(userId, id);
      if (!program) jsonError(404, "Program not found.");
      const dayId = Math.trunc(Number(c.req.query("dayId") || 0));
      if (dayId > 0) {
        const day = await fetchDayDetail(userId, id, dayId);
        if (!day) jsonError(404, "Day not found.");
        return c.json({ program, day });
      }
      const days = await fetchProgramDays(id);
      return c.json({ program, days });
    }
    const programs = await fetchProgramList(userId);
    return c.json({ programs });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutProgramsRoutes.post("/", async (c) => {
  try {
    const userId = await requireMemberPlanEdit(c);
    const body = await parseJsonBody(c);
    const action = String(c.req.query("action") || body.action || "");
    if (action === "setActive") {
      const programId = Math.trunc(Number(body.programId ?? c.req.query("programId")));
      if (!Number.isFinite(programId) || programId <= 0) jsonError(400, "programId is required.");
      const prog = await query(
        `SELECT id FROM workout_programs WHERE id = $1 AND user_id = $2`,
        [programId, userId]
      );
      if (!prog.rows[0]) jsonError(404, "Program not found.");
      await query(`UPDATE workout_programs SET is_active = FALSE WHERE user_id = $1`, [userId]);
      await query(
        `UPDATE workout_programs SET is_active = TRUE WHERE id = $1 AND user_id = $2`,
        [programId, userId]
      );
      await ensurePreferencesRow(userId);
      await query(
        `UPDATE workout_preferences SET active_program_id = $2 WHERE user_id = $1`,
        [userId, programId]
      );
      return c.json({ ok: true, programId });
    }
    const devDateHeader = getDevDateHeader(c);
    const todayIso = effectiveTodayIso(devDateHeader);
    const existingProgramId = body.id != null ? Math.trunc(Number(body.id)) : 0;
    let changeLines: string[] = [];

    if (existingProgramId > 0) {
      const previous = await fetchWorkoutProgramSnapshot(userId, existingProgramId);
      const next = await buildWorkoutSnapFromSaveBody(body);
      if (previous && programHasWorkoutContent(previous)) {
        changeLines = diffWorkoutProgramChanges(previous, next, todayIso);
      }
    }

    const programId = await saveProgram(userId, body, getAuthRole(c) === "admin");

    if (changeLines.length > 0) {
      await appendRoadmapChangeNotes(userId, changeLines, devDateHeader);
    }

    const program = await fetchProgramMeta(userId, programId);
    const days = await fetchProgramDays(programId);
    return c.json({ program, days });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutProgramsRoutes.delete("/", async (c) => {
  try {
    const userId = await requireMemberPlanEdit(c);
    const id = Math.trunc(Number(c.req.query("id") || 0));
    if (id <= 0) jsonError(400, "Program id is required.");
    const active = await query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM workout_sessions
       WHERE program_id = $1 AND user_id = $2 AND status = 'in_progress'`,
      [id, userId]
    );
    if (Number(active.rows[0]?.c) > 0) {
      jsonError(409, "Cannot delete program with an active workout in progress.");
    }
    const del = await query(`DELETE FROM workout_programs WHERE id = $1 AND user_id = $2`, [
      id,
      userId,
    ]);
    if (del.rowCount === 0) jsonError(404, "Program not found.");
    await query(
      `UPDATE workout_preferences SET active_program_id = NULL
       WHERE user_id = $1 AND active_program_id = $2`,
      [userId, id]
    );
    return c.json({ ok: true, id });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutProgramsRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

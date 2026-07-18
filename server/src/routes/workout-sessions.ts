import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query, getPool } from "../db.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { assertMemberCanEditPlans } from "../services/coaching-access.js";
import {
  displayToKg,
  getWeightUnit,
  kgToDisplay,
  repRangeTextFromSets,
  type WeightUnit,
} from "../lib/workout.js";

interface SetLogRow {
  id: number;
  setNumber: number;
  weightKg: string | null;
  reps: number | null;
  completed: boolean;
  completedAt: string | null;
  notes: string | null;
}

interface SessionExerciseRow {
  id: number;
  exerciseId: number;
  exerciseName: string;
  muscleGroup: string;
  sortOrder: number;
  notes: string | null;
  restSeconds: number;
  repMin: number | null;
  repMax: number | null;
}

async function fetchLastCompletedSessionId(
  userId: string,
  programDayId: number
): Promise<number | null> {
  const sessionRes = await query<{ id: number }>(
    `SELECT id FROM workout_sessions
     WHERE user_id = $1 AND program_day_id = $2 AND status = 'completed'
     ORDER BY completed_at DESC NULLS LAST LIMIT 1`,
    [userId, programDayId]
  );
  return sessionRes.rows[0]?.id ?? null;
}

type PreviousSetSnapshot = {
  setNumber: number;
  weightKg: number | null;
  reps: number | null;
  notes: string | null;
};

async function fetchPreviousSets(userId: string, programDayId: number) {
  const sessionId = await fetchLastCompletedSessionId(userId, programDayId);
  if (!sessionId) return {};

  const res = await query<{
    exerciseId: number;
    setNumber: number;
    weightKg: string | null;
    reps: number | null;
    notes: string | null;
  }>(
    `SELECT se.exercise_id AS "exerciseId", sl.set_number AS "setNumber",
            sl.weight_kg AS "weightKg", sl.reps, sl.notes
     FROM session_exercises se
     JOIN set_logs sl ON sl.session_exercise_id = se.id
     WHERE se.session_id = $1 AND sl.completed = TRUE
     ORDER BY se.sort_order, sl.set_number`,
    [sessionId]
  );

  const map: Record<number, PreviousSetSnapshot[]> = {};
  for (const row of res.rows) {
    if (!map[row.exerciseId]) map[row.exerciseId] = [];
    map[row.exerciseId].push({
      setNumber: row.setNumber,
      weightKg: row.weightKg != null ? Number(row.weightKg) : null,
      reps: row.reps,
      notes: row.notes,
    });
  }
  return map;
}

async function fetchPreviousSessionSummary(userId: string, programDayId: number) {
  const sessionId = await fetchLastCompletedSessionId(userId, programDayId);
  if (!sessionId) return null;

  const sessRes = await query<{ elapsedSeconds: number }>(
    `SELECT elapsed_seconds AS "elapsedSeconds"
     FROM workout_sessions WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [sessionId, userId]
  );
  const elapsedSeconds = Math.max(0, Number(sessRes.rows[0]?.elapsedSeconds) || 0);

  const unit = await getWeightUnit(userId);
  const setsRes = await query<{ weightKg: string | null; reps: number | null }>(
    `SELECT sl.weight_kg AS "weightKg", sl.reps
     FROM session_exercises se
     JOIN set_logs sl ON sl.session_exercise_id = se.id
     WHERE se.session_id = $1 AND sl.completed = TRUE`,
    [sessionId]
  );

  let volume = 0;
  for (const row of setsRes.rows) {
    if (row.reps == null || row.reps <= 0) continue;
    const display =
      row.weightKg != null ? kgToDisplay(Number(row.weightKg), unit) ?? 0 : 0;
    volume += display * row.reps;
  }

  return {
    elapsedSeconds,
    volume: Math.round(volume),
  };
}

async function fetchPreviousExerciseNotes(userId: string, programDayId: number) {
  const sessionId = await fetchLastCompletedSessionId(userId, programDayId);
  if (!sessionId) return {};

  const res = await query<{ exerciseId: number; notes: string | null }>(
    `SELECT se.exercise_id AS "exerciseId", se.notes
     FROM session_exercises se
     WHERE se.session_id = $1`,
    [sessionId]
  );

  const map: Record<number, string | null> = {};
  for (const row of res.rows) {
    map[row.exerciseId] = row.notes;
  }
  return map;
}

async function loadSessionPayload(sessionId: number, userId: string, unit: WeightUnit) {
  const sessRes = await query<{
    id: number;
    programId: number;
    programDayId: number;
    programName: string;
    dayName: string;
    status: string;
    startedAt: string;
    elapsedSeconds: number;
    sessionNotes: string | null;
  }>(
    `SELECT ws.id, ws.program_id AS "programId", ws.program_day_id AS "programDayId",
            wp.name AS "programName", pd.name AS "dayName", ws.status,
            ws.started_at AS "startedAt", ws.elapsed_seconds AS "elapsedSeconds",
            ws.session_notes AS "sessionNotes"
     FROM workout_sessions ws
     JOIN workout_programs wp ON wp.id = ws.program_id
     JOIN program_days pd ON pd.id = ws.program_day_id
     WHERE ws.id = $1 AND ws.user_id = $2`,
    [sessionId, userId]
  );
  const session = sessRes.rows[0];
  if (!session) return null;

  const exRes = await query<SessionExerciseRow>(
    `SELECT se.id, se.exercise_id AS "exerciseId", e.name AS "exerciseName",
            e.muscle_group AS "muscleGroup", se.sort_order AS "sortOrder",
            se.notes,
            COALESCE(pde.rest_seconds, 90) AS "restSeconds",
            (SELECT MIN(ps.rep_min) FROM prescribed_sets ps WHERE ps.program_day_exercise_id = se.program_day_exercise_id) AS "repMin",
            (SELECT MAX(ps.rep_max) FROM prescribed_sets ps WHERE ps.program_day_exercise_id = se.program_day_exercise_id) AS "repMax"
     FROM session_exercises se
     JOIN exercise_catalog e ON e.id = se.exercise_id
     LEFT JOIN program_day_exercises pde ON pde.id = se.program_day_exercise_id
     WHERE se.session_id = $1
     ORDER BY se.sort_order, se.id`,
    [sessionId]
  );

  const previous = await fetchPreviousSets(userId, session.programDayId);

  const exercises = [];
  for (const ex of exRes.rows) {
    const setsRes = await query<SetLogRow>(
      `SELECT id, set_number AS "setNumber", weight_kg AS "weightKg", reps,
              completed, completed_at AS "completedAt", notes
       FROM set_logs WHERE session_exercise_id = $1 ORDER BY set_number`,
      [ex.id]
    );
    const prescribedRes = await query<{ repMin: number; repMax: number }>(
      `SELECT rep_min AS "repMin", rep_max AS "repMax"
       FROM prescribed_sets ps
       JOIN session_exercises se ON se.program_day_exercise_id = ps.program_day_exercise_id
       WHERE se.id = $1
       ORDER BY ps.set_number`,
      [ex.id]
    );
    const repRangeText = repRangeTextFromSets(prescribedRes.rows) || null;
    exercises.push({
      ...ex,
      repRangeText,
      lastTime: previous[ex.exerciseId] ?? [],
      sets: setsRes.rows.map((s) => ({
        id: s.id,
        setNumber: s.setNumber,
        weightKg: s.weightKg != null ? Number(s.weightKg) : null,
        weightDisplay: kgToDisplay(s.weightKg != null ? Number(s.weightKg) : null, unit),
        reps: s.reps,
        completed: s.completed,
        completedAt: s.completedAt,
        notes: s.notes,
      })),
    });
  }

  return { session, exercises, weightUnit: unit };
}

async function replaceSessionExercise(
  userId: string,
  sessionId: number,
  sessionExerciseId: number,
  newExerciseId: number,
  scope: "session" | "plan",
  unit: WeightUnit
) {
  await assertMemberCanEditPlans(userId);

  if (newExerciseId <= 0) jsonError(400, "newExerciseId is required.");

  const exerciseExists = await query<{ id: number }>(
    `SELECT id FROM exercise_catalog WHERE id = $1`,
    [newExerciseId]
  );
  if (!exerciseExists.rows[0]) jsonError(404, "Exercise not found.");

  const seRes = await query<{
    id: number;
    exerciseId: number;
    programDayExerciseId: number | null;
  }>(
    `SELECT se.id, se.exercise_id AS "exerciseId", se.program_day_exercise_id AS "programDayExerciseId"
     FROM session_exercises se
     JOIN workout_sessions ws ON ws.id = se.session_id
     WHERE se.id = $1 AND ws.id = $2 AND ws.user_id = $3 AND ws.status = 'in_progress'`,
    [sessionExerciseId, sessionId, userId]
  );
  const se = seRes.rows[0];
  if (!se) jsonError(404, "Exercise not found in this session.");
  if (se.exerciseId === newExerciseId) {
    jsonError(400, "That exercise is already in this slot.");
  }

  if (scope === "plan") {
    if (!se.programDayExerciseId) {
      jsonError(400, "This exercise is not linked to your workout plan.");
    }
    const planUpd = await query<{ id: number }>(
      `UPDATE program_day_exercises pde SET exercise_id = $3
       FROM program_days pd
       JOIN workout_programs wp ON wp.id = pd.program_id
       WHERE pde.id = $1 AND pde.program_day_id = pd.id AND wp.user_id = $2
       RETURNING pde.id`,
      [se.programDayExerciseId, userId, newExerciseId]
    );
    if (!planUpd.rows[0]) jsonError(404, "Workout plan exercise not found.");
  }

  await query(
    `UPDATE session_exercises SET exercise_id = $2 WHERE id = $1`,
    [sessionExerciseId, newExerciseId]
  );

  await query(
    `UPDATE set_logs SET weight_kg = NULL, reps = NULL, completed = FALSE, completed_at = NULL, notes = NULL
     WHERE session_exercise_id = $1`,
    [sessionExerciseId]
  );

  const payload = await loadSessionPayload(sessionId, userId, unit);
  if (!payload) jsonError(404, "Active session not found.");
  return payload;
}

async function startSession(userId: string, programDayId: number) {
  const active = await query<{ id: number; programDayId: number }>(
    `SELECT id, program_day_id AS "programDayId"
     FROM workout_sessions
     WHERE user_id = $1 AND status = 'in_progress'
     LIMIT 1`,
    [userId]
  );
  if (active.rows[0]) {
    if (active.rows[0].programDayId === programDayId) {
      const unit = await getWeightUnit(userId);
      return loadSessionPayload(active.rows[0].id, userId, unit);
    }
    jsonError(409, "You already have a workout in progress.", {
      sessionId: active.rows[0].id,
    });
  }

  const dayRes = await query<{
    id: number;
    programId: number;
    dayType: string;
    name: string;
  }>(
    `SELECT pd.id, pd.program_id AS "programId", pd.day_type AS "dayType", pd.name
     FROM program_days pd
     JOIN workout_programs wp ON wp.id = pd.program_id
     WHERE pd.id = $1 AND wp.user_id = $2`,
    [programDayId, userId]
  );
  const day = dayRes.rows[0];
  if (!day) jsonError(404, "Workout day not found.");
  if (day.dayType === "rest") jsonError(400, "Cannot start a session on a rest day.");

  const templateEx = await query<{
    id: number;
    exerciseId: number;
    restSeconds: number;
    notesTemplate: string | null;
    sortOrder: number;
  }>(
    `SELECT pde.id, pde.exercise_id AS "exerciseId", pde.rest_seconds AS "restSeconds",
            pde.notes_template AS "notesTemplate", pde.sort_order AS "sortOrder"
     FROM program_day_exercises pde
     WHERE pde.program_day_id = $1
     ORDER BY pde.sort_order, pde.id`,
    [programDayId]
  );
  if (templateEx.rows.length === 0) jsonError(400, "This workout day has no exercises.");

  const previousExerciseNotes = await fetchPreviousExerciseNotes(userId, programDayId);

  const pool = getPool();
  const client = await pool.connect();
  let sessionId = 0;
  try {
    await client.query("BEGIN");
    const sessIns = await client.query<{ id: number }>(
      `INSERT INTO workout_sessions (user_id, program_id, program_day_id, status, session_date)
       VALUES ($1, $2, $3, 'in_progress', CURRENT_DATE) RETURNING id`,
      [userId, day.programId, programDayId]
    );
    sessionId = sessIns.rows[0]!.id;

    for (const tex of templateEx.rows) {
      const prevNotes = previousExerciseNotes[tex.exerciseId];
      const notes =
        prevNotes !== undefined ? prevNotes : (tex.notesTemplate ?? null);
      const seIns = await client.query<{ id: number }>(
        `INSERT INTO session_exercises
           (session_id, exercise_id, program_day_exercise_id, sort_order, notes)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [sessionId, tex.exerciseId, tex.id, tex.sortOrder, notes]
      );
      const seId = seIns.rows[0]!.id;

      const prescribed = await client.query<{ setNumber: number }>(
        `SELECT set_number AS "setNumber" FROM prescribed_sets
         WHERE program_day_exercise_id = $1 ORDER BY set_number`,
        [tex.id]
      );
      const setNumbers =
        prescribed.rows.length > 0
          ? prescribed.rows.map((r) => r.setNumber)
          : [1, 2, 3];

      for (const setNumber of setNumbers) {
        await client.query(
          `INSERT INTO set_logs (session_exercise_id, set_number, weight_kg, reps, completed)
           VALUES ($1, $2, NULL, NULL, FALSE)`,
          [seId, setNumber]
        );
      }
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  const unit = await getWeightUnit(userId);
  return loadSessionPayload(sessionId, userId, unit);
}

export const workoutSessionsRoutes = new Hono();

workoutSessionsRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const unit = await getWeightUnit(userId);

    if (c.req.query("active") === "1") {
      const active = await query<{ id: number }>(
        `SELECT id FROM workout_sessions WHERE user_id = $1 AND status = 'in_progress' LIMIT 1`,
        [userId]
      );
      const id = active.rows[0]?.id;
      if (!id) return c.json({ session: null });
      const payload = await loadSessionPayload(id, userId, unit);
      return c.json(payload);
    }

    const sessionId = Math.trunc(Number(c.req.query("id") || 0));
    if (sessionId > 0) {
      const payload = await loadSessionPayload(sessionId, userId, unit);
      if (!payload) jsonError(404, "Session not found.");
      return c.json(payload);
    }

    const programDayId = Math.trunc(Number(c.req.query("previousForDay") || 0));
    if (programDayId > 0) {
      const previous = await fetchPreviousSets(userId, programDayId);
      return c.json({ previous });
    }

    const summaryDayId = Math.trunc(Number(c.req.query("previousSummaryForDay") || 0));
    if (summaryDayId > 0) {
      const previous = await fetchPreviousSessionSummary(userId, summaryDayId);
      return c.json({ previous });
    }

    const limit = Math.min(50, Math.trunc(Number(c.req.query("limit") || 20)));
    const res = await query<{
      id: number;
      dayName: string;
      programName: string;
      completedAt: string;
      elapsedSeconds: number;
    }>(
      `SELECT ws.id, pd.name AS "dayName", wp.name AS "programName",
              ws.completed_at AS "completedAt", ws.elapsed_seconds AS "elapsedSeconds"
       FROM workout_sessions ws
       JOIN program_days pd ON pd.id = ws.program_day_id
       JOIN workout_programs wp ON wp.id = ws.program_id
       WHERE ws.user_id = $1 AND ws.status = 'completed'
       ORDER BY ws.completed_at DESC LIMIT $2`,
      [userId, limit]
    );
    return c.json({ sessions: res.rows });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutSessionsRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const action = String(c.req.query("action") || body.action || "start");

    if (action === "complete" || action === "abandon") {
      const sessionId = Math.trunc(Number(body.sessionId ?? c.req.query("id")));
      if (!Number.isFinite(sessionId) || sessionId <= 0) jsonError(400, "sessionId is required.");
      const status = action === "complete" ? "completed" : "abandoned";
      const markCompleted = action === "complete";
      const elapsedSeconds =
        body.elapsedSeconds != null && !Number.isNaN(Number(body.elapsedSeconds))
          ? Math.max(0, Math.trunc(Number(body.elapsedSeconds)))
          : undefined;
      const sessionNotes =
        body.sessionNotes != null ? String(body.sessionNotes).slice(0, 2000) : undefined;

      const res = await query(
        `UPDATE workout_sessions SET
           status = $3,
           completed_at = CASE WHEN $4 THEN NOW() ELSE completed_at END,
           elapsed_seconds = COALESCE($5, elapsed_seconds),
           session_notes = COALESCE($6, session_notes),
           last_saved_at = NOW()
         WHERE id = $1 AND user_id = $2 AND status = 'in_progress'`,
        [
          sessionId,
          userId,
          status,
          markCompleted,
          elapsedSeconds ?? null,
          sessionNotes ?? null,
        ]
      );
      if (res.rowCount === 0) jsonError(404, "Active session not found.");
      return c.json({ ok: true, status });
    }

    const programDayId = Math.trunc(Number(body.programDayId));
    if (!Number.isFinite(programDayId) || programDayId <= 0) {
      jsonError(400, "programDayId is required.");
    }
    const payload = await startSession(userId, programDayId);
    return c.json(payload, 201);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutSessionsRoutes.patch("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const unit = await getWeightUnit(userId);
    const sessionId = Math.trunc(Number(body.sessionId));
    if (!Number.isFinite(sessionId) || sessionId <= 0) jsonError(400, "sessionId is required.");

    const owns = await query(
      `SELECT id FROM workout_sessions WHERE id = $1 AND user_id = $2 AND status = 'in_progress'`,
      [sessionId, userId]
    );
    if (!owns.rows[0]) jsonError(404, "Active session not found.");

    const replace = body.replaceExercise as
      | { sessionExerciseId?: unknown; newExerciseId?: unknown; scope?: unknown }
      | undefined;
    if (replace != null && typeof replace === "object") {
      const sessionExerciseId = Math.trunc(Number(replace.sessionExerciseId));
      const newExerciseId = Math.trunc(Number(replace.newExerciseId));
      const scope = replace.scope === "plan" ? "plan" : "session";
      if (!Number.isFinite(sessionExerciseId) || sessionExerciseId <= 0) {
        jsonError(400, "sessionExerciseId is required.");
      }
      const payload = await replaceSessionExercise(
        userId,
        sessionId,
        sessionExerciseId,
        newExerciseId,
        scope,
        unit
      );
      return c.json(payload);
    }

    if (body.setLogId != null) {
      const setLogId = Math.trunc(Number(body.setLogId));
      const notesOnly =
        body.notes !== undefined &&
        body.completed === undefined &&
        body.reps === undefined &&
        body.weight === undefined &&
        body.weightKg === undefined;

      if (notesOnly) {
        const locked = await query<{ completed: boolean }>(
          `SELECT sl.completed
           FROM set_logs sl
           JOIN session_exercises se ON se.id = sl.session_exercise_id
           JOIN workout_sessions ws ON ws.id = se.session_id
           WHERE sl.id = $1 AND ws.id = $2 AND ws.user_id = $3`,
          [setLogId, sessionId, userId]
        );
        if (!locked.rows[0]) jsonError(404, "Set not found.");
        if (locked.rows[0].completed) {
          jsonError(400, "Mark the set incomplete before editing notes.");
        }

        const notesUpd = await query<{ id: number }>(
          `UPDATE set_logs sl SET notes = $4
           FROM session_exercises se
           JOIN workout_sessions ws ON ws.id = se.session_id
           WHERE sl.id = $1 AND sl.session_exercise_id = se.id
             AND ws.id = $2 AND ws.user_id = $3
           RETURNING sl.id`,
          [setLogId, sessionId, userId, String(body.notes ?? "").slice(0, 500)]
        );
        if (!notesUpd.rows[0]) jsonError(404, "Set not found.");
      } else {
        const completed = body.completed === true || body.completed === "true";
        const reps =
          body.reps != null && body.reps !== "" && !Number.isNaN(Number(body.reps))
            ? Math.trunc(Number(body.reps))
            : null;
        let weightKg: number | null = null;
        if (body.weight != null && body.weight !== "") {
          weightKg = displayToKg(Number(body.weight), unit);
        } else if (body.weightKg != null && body.weightKg !== "") {
          weightKg = Number(body.weightKg);
        }

        const upd = await query<{ id: number }>(
          `UPDATE set_logs sl SET
             weight_kg = COALESCE($4, weight_kg),
             reps = COALESCE($5, reps),
             completed = $6,
             completed_at = CASE WHEN $6 THEN NOW() ELSE NULL END
           FROM session_exercises se
           JOIN workout_sessions ws ON ws.id = se.session_id
           WHERE sl.id = $1 AND sl.session_exercise_id = se.id
             AND ws.id = $2 AND ws.user_id = $3
           RETURNING sl.id`,
          [setLogId, sessionId, userId, weightKg, reps, completed]
        );
        if (!upd.rows[0]) jsonError(404, "Set not found.");

        if (body.notes !== undefined) {
          try {
            await query(
              `UPDATE set_logs sl SET notes = $4
               FROM session_exercises se
               JOIN workout_sessions ws ON ws.id = se.session_id
               WHERE sl.id = $1 AND sl.session_exercise_id = se.id
                 AND ws.id = $2 AND ws.user_id = $3`,
              [setLogId, sessionId, userId, String(body.notes ?? "").slice(0, 500)]
            );
          } catch {
            /* notes column optional until migration 014 is applied */
          }
        }
      }
    }

    if (body.sessionExerciseId != null && body.notes !== undefined) {
      const seId = Math.trunc(Number(body.sessionExerciseId));
      const notesText = String(body.notes ?? "").slice(0, 2000);
      await query(
        `UPDATE session_exercises se SET notes = $4
         FROM workout_sessions ws
         WHERE se.id = $1 AND se.session_id = ws.id AND ws.id = $2 AND ws.user_id = $3`,
        [seId, sessionId, userId, notesText]
      );
      await query(
        `UPDATE program_day_exercises pde SET notes_template = $4
         FROM session_exercises se
         JOIN workout_sessions ws ON ws.id = se.session_id
         WHERE se.id = $1 AND ws.id = $2 AND ws.user_id = $3
           AND pde.id = se.program_day_exercise_id`,
        [seId, sessionId, userId, notesText]
      );
    }

    const elapsedSeconds =
      body.elapsedSeconds != null && !Number.isNaN(Number(body.elapsedSeconds))
        ? Math.max(0, Math.trunc(Number(body.elapsedSeconds)))
        : undefined;

    await query(
      `UPDATE workout_sessions SET
         last_saved_at = NOW(),
         elapsed_seconds = COALESCE($3, elapsed_seconds)
       WHERE id = $1 AND user_id = $2`,
      [sessionId, userId, elapsedSeconds ?? null]
    );

    const setLogId = body.setLogId != null ? Math.trunc(Number(body.setLogId)) : null;
    const completedResponse =
      body.completed === true || body.completed === "true";
    if (setLogId && completedResponse) {
      const setRes = await query<SetLogRow>(
        `SELECT sl.id, sl.set_number AS "setNumber", sl.weight_kg AS "weightKg", sl.reps,
                sl.completed, sl.completed_at AS "completedAt"
         FROM set_logs sl WHERE sl.id = $1`,
        [setLogId]
      );
      const row = setRes.rows[0];
      return c.json({
        ok: true,
        setLog: row
          ? {
              ...row,
              weightKg: row.weightKg != null ? Number(row.weightKg) : null,
              weightDisplay: kgToDisplay(
                row.weightKg != null ? Number(row.weightKg) : null,
                unit
              ),
            }
          : null,
        elapsedSeconds,
      });
    }

    return c.json({ ok: true, elapsedSeconds });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutSessionsRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

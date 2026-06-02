import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { catalogVisibilityClause } from "../lib/catalog-visibility.js";
import { exerciseFromCatalogRow } from "../lib/catalog-exercise.js";
import { sanitizeExercisePayload, MUSCLE_GROUPS } from "../lib/exercise-payload.js";
import { getAuthRole, getAuthUserId, requireAdminRoleMiddleware } from "../middleware/auth.js";
import { query } from "../db.js";
import { jsonError, parseJsonBody } from "../lib/http.js";
import { exerciseUsedInAnyProgram } from "../lib/exercise-catalog-access.js";
import { searchExerciseCatalog } from "../services/exercise-catalog-search.js";
import {
  isUniqueViolation as submissionUniqueViolation,
  submitExerciseForApproval,
} from "../services/exercise-submissions.js";

interface ExerciseRow {
  id: number;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
}

const SELECT_SQL = `SELECT id, name, muscle_group AS "muscleGroup", equipment,
  default_notes AS "defaultNotes", is_bodyweight AS "isBodyweight"`;

async function fetchExercises(userId: string, isAdmin: boolean, filters: { muscle?: string }) {
  const params: unknown[] = [];
  const clauses: string[] = [];

  if (isAdmin) {
    if (filters.muscle) {
      params.push(filters.muscle);
      clauses.push(`muscle_group = $${params.length}`);
    }
  } else {
    params.push(userId);
    clauses.push(catalogVisibilityClause("", params.length));
    if (filters.muscle) {
      params.push(filters.muscle);
      clauses.push(`muscle_group = $${params.length}`);
    }
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const res = await query<ExerciseRow>(
    `${SELECT_SQL} FROM exercise_catalog ${where} ORDER BY name ASC`,
    params
  );
  return res.rows.map(exerciseFromCatalogRow);
}

async function fetchExerciseById(id: number) {
  const res = await query<ExerciseRow>(
    `${SELECT_SQL} FROM exercise_catalog WHERE id = $1 LIMIT 1`,
    [id]
  );
  return res.rows[0] ? exerciseFromCatalogRow(res.rows[0]) : null;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

export const exercisesRoutes = new Hono();

exercisesRoutes.post("/submit", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const result = await submitExerciseForApproval(getAuthUserId(c), body);
    return c.json(result, 201);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    if (submissionUniqueViolation(err)) {
      return c.json({ error: "A submission with this name already exists." }, 409);
    }
    return c.json(
      {
        error: err instanceof Error ? err.message : "Could not submit exercise.",
        detail: dbErrorMessage(err),
      },
      400
    );
  }
});

exercisesRoutes.use("/", async (c, next) => {
  const method = c.req.method;
  if (method === "POST" || method === "PUT" || method === "DELETE") {
    return requireAdminRoleMiddleware(c, next);
  }
  await next();
});

exercisesRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  const isAdmin = getAuthRole(c) === "admin";
  try {
    const muscle = c.req.query("muscle");
    const exercises = await fetchExercises(userId, isAdmin, {
      muscle: muscle ? sanitizeExercisePayload({ muscleGroup: muscle }, false).muscleGroup : undefined,
    });
    return c.json({ exercises, muscleGroups: MUSCLE_GROUPS });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

exercisesRoutes.get("/search", async (c) => {
  try {
    const q = String(c.req.query("q") || "").trim();
    if (q.length < 2) {
      return c.json({ results: [], stage: "none" as const });
    }
    const results = await searchExerciseCatalog(q, 30, {
      userId: getAuthUserId(c),
      isAdmin: getAuthRole(c) === "admin",
    });
    return c.json({ results, stage: results.length ? ("catalog" as const) : ("none" as const) });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err), detail: dbErrorMessage(err) }, 500);
  }
});

exercisesRoutes.post("/", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const exercise = sanitizeExercisePayload(body, false);
    const res = await query<{ id: number }>(
      `INSERT INTO exercise_catalog (
         name, muscle_group, equipment, default_notes, is_bodyweight, approval_status
       ) VALUES ($1, $2, $3, $4, $5, 'approved')
       RETURNING id`,
      [
        exercise.name,
        exercise.muscleGroup,
        exercise.equipment,
        exercise.defaultNotes,
        exercise.isBodyweight,
      ]
    );
    const id = res.rows[0]?.id;
    const saved = id != null ? await fetchExerciseById(id) : null;
    return c.json({ exercise: saved }, 201);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    if (isUniqueViolation(err)) {
      return c.json({ error: "That exercise name already exists in the database." }, 409);
    }
    return c.json(
      { error: err instanceof Error ? err.message : "Could not add exercise.", detail: dbErrorMessage(err) },
      500
    );
  }
});

exercisesRoutes.put("/", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const exercise = sanitizeExercisePayload(body, true);
    const existing = await fetchExerciseById(exercise.id!);
    if (!existing) {
      return c.json({ error: "Exercise not found." }, 404);
    }
    await query(
      `UPDATE exercise_catalog SET
         name = $2,
         muscle_group = $3,
         equipment = $4,
         default_notes = $5,
         is_bodyweight = $6,
         updated_at = NOW()
       WHERE id = $1`,
      [
        exercise.id,
        exercise.name,
        exercise.muscleGroup,
        exercise.equipment,
        exercise.defaultNotes,
        exercise.isBodyweight,
      ]
    );
    const saved = await fetchExerciseById(exercise.id!);
    return c.json({ exercise: saved });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    if (isUniqueViolation(err)) {
      return c.json({ error: "That exercise name already exists in the database." }, 409);
    }
    return c.json(
      { error: err instanceof Error ? err.message : "Could not update exercise.", detail: dbErrorMessage(err) },
      500
    );
  }
});

exercisesRoutes.delete("/", async (c) => {
  try {
    let body: Record<string, unknown> = {};
    try {
      body = await parseJsonBody(c);
    } catch {
      body = {};
    }
    let id = body.id != null ? Math.trunc(Number(body.id)) : 0;
    if (id <= 0) id = Math.trunc(Number(c.req.query("id") || 0));
    if (id <= 0) jsonError(400, "Valid exercise id is required.");
    const existing = await fetchExerciseById(id);
    if (!existing) {
      return c.json({ error: "Exercise not found." }, 404);
    }
    if (await exerciseUsedInAnyProgram(id)) {
      return c.json(
        {
          error: "This exercise is used in a workout program. Remove it from all programs before deleting.",
        },
        409
      );
    }
    await query("DELETE FROM exercise_catalog WHERE id = $1", [id]);
    return c.json({ ok: true, id });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

exercisesRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

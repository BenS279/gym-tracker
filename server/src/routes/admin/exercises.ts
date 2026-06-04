import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { exerciseFromCatalogRow } from "../../lib/catalog-exercise.js";
import { exerciseUsedInAnyProgram } from "../../lib/exercise-catalog-access.js";
import { sanitizeExercisePayload } from "../../lib/exercise-payload.js";
import { parseJsonBody } from "../../lib/http.js";
import { getAdminId } from "../../middleware/admin-auth.js";
import { query } from "../../db.js";
import { recordAdminAudit } from "../../services/admin-audit.js";
import { exerciseCatalogHasApprovalColumns } from "../../lib/db-schema.js";
import { searchExerciseCatalog } from "../../services/exercise-catalog-search.js";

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

export const adminExercisesRoutes = new Hono();

adminExercisesRoutes.get("/", async (c) => {
  try {
    const hasApproval = await exerciseCatalogHasApprovalColumns();
    const where = hasApproval ? `WHERE approval_status = 'approved'` : "";
    const res = await query<ExerciseRow>(
      `${SELECT_SQL} FROM exercise_catalog ${where} ORDER BY name ASC`
    );
    return c.json({ exercises: res.rows.map(exerciseFromCatalogRow) });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminExercisesRoutes.get("/search", async (c) => {
  try {
    const q = String(c.req.query("q") || "").trim();
    if (q.length < 2) {
      return c.json({ results: [], stage: "none" as const });
    }
    const results = await searchExerciseCatalog(q, 30, { userId: "", isAdmin: true });
    return c.json({ results, stage: results.length ? ("catalog" as const) : ("none" as const) });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminExercisesRoutes.post("/", async (c) => {
  const adminId = getAdminId(c);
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
    if (id) {
      await recordAdminAudit(adminId, "exercise.create", {
        targetType: "exercise",
        targetId: String(id),
        metadata: { name: exercise.name },
      });
    }
    return c.json({ exercise: saved }, 201);
  } catch (err) {
    if (isUniqueViolation(err)) {
      return c.json({ error: "That exercise name already exists in the database." }, 409);
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminExercisesRoutes.put("/:id", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = Math.trunc(Number(c.req.param("id")));
    if (id <= 0) return c.json({ error: "Valid exercise id is required." }, 400);
    const existing = await fetchExerciseById(id);
    if (!existing) return c.json({ error: "Exercise not found." }, 404);
    const body = await parseJsonBody(c);
    const exercise = sanitizeExercisePayload({ ...body, id }, true);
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
    await recordAdminAudit(adminId, "exercise.update", {
      targetType: "exercise",
      targetId: String(id),
      metadata: { name: exercise.name },
    });
    return c.json({ exercise: saved });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return c.json({ error: "That exercise name already exists in the database." }, 409);
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminExercisesRoutes.delete("/:id", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = Math.trunc(Number(c.req.param("id")));
    if (id <= 0) return c.json({ error: "Valid exercise id is required." }, 400);
    const existing = await fetchExerciseById(id);
    if (!existing) return c.json({ error: "Exercise not found." }, 404);
    if (await exerciseUsedInAnyProgram(id)) {
      return c.json(
        {
          error: "This exercise is used in a workout program. Remove it from all programs before deleting.",
        },
        409
      );
    }
    await query("DELETE FROM exercise_catalog WHERE id = $1", [id]);
    await recordAdminAudit(adminId, "exercise.delete", {
      targetType: "exercise",
      targetId: String(id),
      metadata: { name: existing.name },
    });
    return c.json({ ok: true, id });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

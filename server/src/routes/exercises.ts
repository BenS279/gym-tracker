import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { jsonError, parseJsonBody } from "../lib/http.js";

const MUSCLE_GROUPS = [
  "chest",
  "back",
  "shoulders",
  "legs",
  "arms",
  "core",
  "full body",
  "other",
] as const;

function normalizeMuscle(value: unknown): string {
  const v = String(value ?? "other").trim().toLowerCase();
  return MUSCLE_GROUPS.includes(v as (typeof MUSCLE_GROUPS)[number]) ? v : "other";
}

function mapExerciseRow(row: {
  id: number;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
}) {
  return {
    id: row.id,
    name: row.name,
    muscleGroup: row.muscleGroup,
    equipment: row.equipment,
    defaultNotes: row.defaultNotes,
    isBodyweight: row.isBodyweight,
  };
}

const SELECT_EXERCISE = `SELECT e.id,
  e.name,
  e.muscle_group AS "muscleGroup",
  e.equipment,
  e.default_notes AS "defaultNotes",
  e.is_bodyweight AS "isBodyweight"
FROM exercise_catalog e`;

async function fetchExercises(userId: string, filters: { muscle?: string }) {
  const clauses = ["e.user_id = $1"];
  const params: unknown[] = [userId];
  if (filters.muscle) {
    params.push(filters.muscle);
    clauses.push(`e.muscle_group = $${params.length}`);
  }
  const res = await query<Parameters<typeof mapExerciseRow>[0]>(
    `${SELECT_EXERCISE} WHERE ${clauses.join(" AND ")} ORDER BY e.name ASC`,
    params
  );
  return res.rows.map(mapExerciseRow);
}

export const exercisesRoutes = new Hono();

exercisesRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const muscle = c.req.query("muscle");
    const exercises = await fetchExercises(userId, {
      muscle: muscle ? normalizeMuscle(muscle) : undefined,
    });
    return c.json({ exercises, muscleGroups: MUSCLE_GROUPS });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

exercisesRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const name = String(body.name ?? "").trim();
    if (!name) jsonError(400, "name is required.");
    const res = await query<{ id: number }>(
      `INSERT INTO exercise_catalog (
         user_id, name, muscle_group, equipment, default_notes, is_bodyweight
       ) VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        userId,
        name.slice(0, 120),
        normalizeMuscle(body.muscleGroup),
        body.equipment != null ? String(body.equipment).slice(0, 64) : null,
        body.defaultNotes != null ? String(body.defaultNotes).slice(0, 500) : null,
        body.isBodyweight === true,
      ]
    );
    const id = res.rows[0]?.id;
    const list = id != null ? await fetchExercises(userId, {}) : [];
    const exercise = list.find((e) => e.id === id);
    return c.json({ exercise }, 201);
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

exercisesRoutes.put("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const id = Math.trunc(Number(body.id));
    if (!Number.isFinite(id) || id <= 0) jsonError(400, "Valid exercise id is required.");
    const name = String(body.name ?? "").trim();
    if (!name) jsonError(400, "name is required.");
    const res = await query(
      `UPDATE exercise_catalog SET
         name = $3,
         muscle_group = $4,
         equipment = $5,
         default_notes = $6,
         is_bodyweight = $7
       WHERE id = $1 AND user_id = $2`,
      [
        id,
        userId,
        name.slice(0, 120),
        normalizeMuscle(body.muscleGroup),
        body.equipment != null ? String(body.equipment).slice(0, 64) : null,
        body.defaultNotes != null ? String(body.defaultNotes).slice(0, 500) : null,
        body.isBodyweight === true,
      ]
    );
    if (res.rowCount === 0) jsonError(404, "Exercise not found.");
    const exercises = await fetchExercises(userId, {});
    const exercise = exercises.find((e) => e.id === id);
    return c.json({ exercise });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

exercisesRoutes.delete("/", async (c) => {
  const userId = getAuthUserId(c);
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
    const used = await query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM program_day_exercises pde
       JOIN program_days pd ON pd.id = pde.program_day_id
       JOIN workout_programs wp ON wp.id = pd.program_id
       WHERE pde.exercise_id = $1 AND wp.user_id = $2`,
      [id, userId]
    );
    if (Number(used.rows[0]?.c) > 0) {
      jsonError(409, "Exercise is used in a program. Remove it from programs first.");
    }
    const del = await query(`DELETE FROM exercise_catalog WHERE id = $1 AND user_id = $2`, [
      id,
      userId,
    ]);
    if (del.rowCount === 0) jsonError(404, "Exercise not found.");
    return c.json({ ok: true, id });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

exercisesRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

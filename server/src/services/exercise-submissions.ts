import { getPool, query } from "../db.js";
import { exerciseFromCatalogRow } from "../lib/catalog-exercise.js";
import {
  exerciseCatalogHasApprovalColumns,
  exerciseSubmissionsTableExists,
} from "../lib/db-schema.js";
import { ensureExerciseApprovalColumns } from "../lib/ensure-exercise-approval-schema.js";
import { sanitizeExercisePayload, type ExercisePayload } from "../lib/exercise-payload.js";

export interface ExerciseSubmissionRow {
  id: number;
  submittedByUserId: string;
  submitterUsername?: string;
  submitterDisplayName?: string;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
  status: string;
  rejectionReason: string | null;
  catalogExerciseId: number | null;
  createdAt: string;
  reviewedAt: string | null;
}

const SELECT_SUBMISSION = `SELECT s.id,
  s.submitted_by_user_id AS "submittedByUserId",
  u.username AS "submitterUsername",
  u.display_name AS "submitterDisplayName",
  s.name,
  s.muscle_group AS "muscleGroup",
  s.equipment,
  s.default_notes AS "defaultNotes",
  s.is_bodyweight AS "isBodyweight",
  s.status,
  s.rejection_reason AS "rejectionReason",
  s.catalog_exercise_id AS "catalogExerciseId",
  s.created_at AS "createdAt",
  s.reviewed_at AS "reviewedAt"
FROM exercise_submissions s
LEFT JOIN users u ON u.id = s.submitted_by_user_id`;

const CATALOG_SELECT = `SELECT id, name, muscle_group AS "muscleGroup", equipment,
  default_notes AS "defaultNotes", is_bodyweight AS "isBodyweight",
  approval_status AS "approvalStatus", submitted_by_user_id AS "submittedByUserId"`;

function isMissingTable(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "42P01"
  );
}

export function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

function formatSubmission(row: ExerciseSubmissionRow) {
  return {
    id: row.id,
    submittedByUserId: row.submittedByUserId,
    submitterUsername: row.submitterUsername ?? null,
    submitterDisplayName: row.submitterDisplayName ?? null,
    name: row.name,
    muscleGroup: row.muscleGroup,
    equipment: row.equipment,
    defaultNotes: row.defaultNotes,
    isBodyweight: row.isBodyweight,
    status: row.status,
    rejectionReason: row.rejectionReason,
    catalogExerciseId: row.catalogExerciseId,
    createdAt: row.createdAt,
    reviewedAt: row.reviewedAt,
  };
}

async function fetchCatalogExercise(id: number) {
  const res = await query(`${CATALOG_SELECT} FROM exercise_catalog WHERE id = $1 LIMIT 1`, [id]);
  return res.rows[0] ? exerciseFromCatalogRow(res.rows[0] as never) : null;
}

async function catalogBlocksNewSubmission(name: string, userId: string): Promise<string | null> {
  const approved = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM exercise_catalog
     WHERE LOWER(name) = LOWER($1) AND approval_status = 'approved'`,
    [name]
  );
  if (Number(approved.rows[0]?.c) > 0) {
    return "This exercise is already in the database. Search for it instead.";
  }

  const otherPending = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM exercise_catalog
     WHERE LOWER(name) = LOWER($1) AND approval_status = 'pending'
       AND submitted_by_user_id IS DISTINCT FROM $2`,
    [name, userId]
  );
  if (Number(otherPending.rows[0]?.c) > 0) {
    return "Someone else already submitted this exercise for approval.";
  }

  return null;
}

async function pendingSubmissionExists(name: string, userId: string): Promise<boolean> {
  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM exercise_submissions
     WHERE status = 'pending' AND LOWER(name) = LOWER($1)
       AND submitted_by_user_id = $2`,
    [name, userId]
  );
  return Number(res.rows[0]?.c) > 0;
}

async function submitLegacyCatalogExercise(userId: string, exercise: ExercisePayload) {
  const res = await query<{ id: number }>(
    `INSERT INTO exercise_catalog (
       user_id, name, muscle_group, equipment, default_notes, is_bodyweight
     ) VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      userId,
      exercise.name,
      exercise.muscleGroup,
      exercise.equipment,
      exercise.defaultNotes,
      exercise.isBodyweight,
    ]
  );
  const catalogId = res.rows[0]?.id;
  if (!catalogId) throw new Error("Could not create exercise for your program.");
  const savedExercise = await fetchCatalogExercise(catalogId);
  return {
    submission: null,
    exercise: savedExercise,
    message: "Exercise saved for your program.",
  };
}

async function submitCatalogPendingOnly(userId: string, exercise: ExercisePayload) {
  const res = await query<{ id: number }>(
    `INSERT INTO exercise_catalog (
       name, muscle_group, equipment, default_notes, is_bodyweight,
       approval_status, submitted_by_user_id
     ) VALUES ($1, $2, $3, $4, $5, 'pending', $6)
     RETURNING id`,
    [
      exercise.name,
      exercise.muscleGroup,
      exercise.equipment,
      exercise.defaultNotes,
      exercise.isBodyweight,
      userId,
    ]
  );
  const catalogId = res.rows[0]?.id;
  if (!catalogId) throw new Error("Could not create exercise for your program.");
  const savedExercise = await fetchCatalogExercise(catalogId);
  return {
    submission: null,
    exercise: savedExercise,
    message:
      "Exercise saved for your program. You can use it now; it will appear for everyone after admin approval.",
  };
}

export async function submitExerciseForApproval(
  userId: string,
  body: Record<string, unknown>
) {
  await ensureExerciseApprovalColumns();
  const exercise = sanitizeExercisePayload(body, false);

  const hasApproval = await exerciseCatalogHasApprovalColumns();
  if (!hasApproval) {
    return submitLegacyCatalogExercise(userId, exercise);
  }

  const blockMsg = await catalogBlocksNewSubmission(exercise.name, userId);
  if (blockMsg) throw new Error(blockMsg);

  const hasSubmissions = await exerciseSubmissionsTableExists();
  if (!hasSubmissions) {
    return submitCatalogPendingOnly(userId, exercise);
  }

  if (await pendingSubmissionExists(exercise.name, userId)) {
    throw new Error("You already submitted this exercise and it is waiting for approval.");
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const catalogRes = await client.query<{ id: number }>(
      `INSERT INTO exercise_catalog (
         name, muscle_group, equipment, default_notes, is_bodyweight,
         approval_status, submitted_by_user_id
       ) VALUES ($1, $2, $3, $4, $5, 'pending', $6)
       RETURNING id`,
      [
        exercise.name,
        exercise.muscleGroup,
        exercise.equipment,
        exercise.defaultNotes,
        exercise.isBodyweight,
        userId,
      ]
    );
    const catalogId = catalogRes.rows[0]?.id;
    if (!catalogId) throw new Error("Could not create exercise for your program.");

    const subRes = await client.query<{ id: number }>(
      `INSERT INTO exercise_submissions (
         submitted_by_user_id, name, muscle_group, equipment, default_notes,
         is_bodyweight, status, catalog_exercise_id
       ) VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7)
       RETURNING id`,
      [
        userId,
        exercise.name,
        exercise.muscleGroup,
        exercise.equipment,
        exercise.defaultNotes,
        exercise.isBodyweight,
        catalogId,
      ]
    );
    const submissionId = subRes.rows[0]?.id;
    if (!submissionId) throw new Error("Could not save submission.");

    await client.query("COMMIT");

    const row = await fetchSubmissionById(submissionId);
    if (!row) throw new Error("Could not load submission.");
    const savedExercise = await fetchCatalogExercise(catalogId);
    return {
      submission: formatSubmission(row),
      exercise: savedExercise,
      message:
        "Exercise saved for your program. You can use it now; it will appear for everyone after admin approval.",
    };
  } catch (err) {
    await client.query("ROLLBACK");
    if (isMissingTable(err)) {
      throw new Error(
        "Exercise submissions are not set up yet. Ask your coach to run the latest database migration."
      );
    }
    if (isUniqueViolation(err)) {
      throw new Error("That exercise name already exists in the database.");
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function fetchSubmissionById(id: number): Promise<ExerciseSubmissionRow | null> {
  const res = await query<ExerciseSubmissionRow>(`${SELECT_SUBMISSION} WHERE s.id = $1 LIMIT 1`, [
    id,
  ]);
  return res.rows[0] ?? null;
}

type OrphanPendingRow = {
  id: number;
  submittedByUserId: string;
  submitterUsername: string | null;
  submitterDisplayName: string | null;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
  catalogExerciseId: number;
  createdAt: string;
};

export async function listExerciseSubmissionsForAdmin(status = "pending") {
  const res = await query<ExerciseSubmissionRow>(
    `${SELECT_SUBMISSION}
     WHERE s.status = $1
     ORDER BY s.created_at ASC`,
    [status]
  );
  const rows = res.rows.map(formatSubmission);

  if (status !== "pending" || !(await exerciseCatalogHasApprovalColumns())) {
    return rows;
  }

  const orphans = await query<OrphanPendingRow>(
    `SELECT e.id AS "catalogExerciseId",
            COALESCE(e.submitted_by_user_id, '') AS "submittedByUserId",
            u.username AS "submitterUsername",
            u.display_name AS "submitterDisplayName",
            e.name,
            e.muscle_group AS "muscleGroup",
            e.equipment,
            e.default_notes AS "defaultNotes",
            e.is_bodyweight AS "isBodyweight",
            e.created_at AS "createdAt"
     FROM exercise_catalog e
     LEFT JOIN users u ON u.id = e.submitted_by_user_id
     WHERE e.approval_status = 'pending'
       AND NOT EXISTS (
         SELECT 1 FROM exercise_submissions s
         WHERE s.catalog_exercise_id = e.id AND s.status = 'pending'
       )
     ORDER BY e.created_at ASC`
  );

  for (const row of orphans.rows) {
    rows.push({
      id: -row.catalogExerciseId,
      submittedByUserId: row.submittedByUserId || "unknown",
      submitterUsername: row.submitterUsername,
      submitterDisplayName: row.submitterDisplayName,
      name: row.name,
      muscleGroup: row.muscleGroup,
      equipment: row.equipment,
      defaultNotes: row.defaultNotes,
      isBodyweight: row.isBodyweight,
      status: "pending",
      rejectionReason: null,
      catalogExerciseId: row.catalogExerciseId,
      createdAt: String(row.createdAt),
      reviewedAt: null,
    });
  }

  return rows;
}

export async function approveExerciseSubmission(
  submissionId: number,
  adminUserId: string
): Promise<{ submission: ReturnType<typeof formatSubmission>; exercise: NonNullable<Awaited<ReturnType<typeof fetchCatalogExercise>>> }> {
  if (submissionId < 0) {
    const catalogId = -submissionId;
    const clash = await query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM exercise_catalog
       WHERE LOWER(name) = LOWER(
         (SELECT name FROM exercise_catalog WHERE id = $1)
       ) AND approval_status = 'approved' AND id <> $1`,
      [catalogId]
    );
    if (Number(clash.rows[0]?.c) > 0) {
      throw new Error("An approved exercise with this name already exists.");
    }
    await query(
      `UPDATE exercise_catalog SET approval_status = 'approved', user_id = NULL WHERE id = $1`,
      [catalogId]
    );
    const exercise = await fetchCatalogExercise(catalogId);
    if (!exercise) throw new Error("Could not load approved exercise.");
    const catalogRow = await query<{ name: string }>(
      `SELECT name FROM exercise_catalog WHERE id = $1`,
      [catalogId]
    );
    return {
      submission: {
        id: submissionId,
        submittedByUserId: "",
        submitterUsername: null,
        submitterDisplayName: null,
        name: catalogRow.rows[0]?.name ?? exercise.name,
        muscleGroup: exercise.muscleGroup,
        equipment: exercise.equipment,
        defaultNotes: exercise.defaultNotes,
        isBodyweight: exercise.isBodyweight,
        status: "approved",
        rejectionReason: null,
        catalogExerciseId: catalogId,
        createdAt: new Date().toISOString(),
        reviewedAt: new Date().toISOString(),
      },
      exercise,
    };
  }

  const row = await fetchSubmissionById(submissionId);
  if (!row) throw new Error("Submission not found.");
  if (row.status !== "pending") throw new Error("This submission was already reviewed.");

  const existingCatalogId = row.catalogExerciseId;

  if (existingCatalogId) {
    const clash = await query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM exercise_catalog
       WHERE LOWER(name) = LOWER($1) AND approval_status = 'approved' AND id <> $2`,
      [row.name, existingCatalogId]
    );
    if (Number(clash.rows[0]?.c) > 0) {
      throw new Error("An approved exercise with this name already exists.");
    }

    await query(
      `UPDATE exercise_catalog SET approval_status = 'approved', user_id = NULL WHERE id = $1`,
      [existingCatalogId]
    );
  } else {
    const blockMsg = await catalogBlocksNewSubmission(row.name, row.submittedByUserId);
    if (blockMsg && !blockMsg.includes("Someone else")) {
      throw new Error(blockMsg);
    }

    const insert = await query<{ id: number }>(
      `INSERT INTO exercise_catalog (
         name, muscle_group, equipment, default_notes, is_bodyweight,
         approval_status, submitted_by_user_id
       ) VALUES ($1, $2, $3, $4, $5, 'approved', $6)
       RETURNING id`,
      [
        row.name,
        row.muscleGroup,
        row.equipment,
        row.defaultNotes,
        row.isBodyweight,
        row.submittedByUserId,
      ]
    );
    const newId = insert.rows[0]?.id;
    if (!newId) throw new Error("Could not add exercise to catalog.");
    await query(`UPDATE exercise_submissions SET catalog_exercise_id = $2 WHERE id = $1`, [
      submissionId,
      newId,
    ]);
  }

  await query(
    `UPDATE exercise_submissions SET
       status = 'approved',
       reviewed_by_user_id = $2,
       reviewed_at = NOW(),
       updated_at = NOW()
     WHERE id = $1`,
    [submissionId, adminUserId]
  );

  const updated = await fetchSubmissionById(submissionId);
  const catalogId = updated?.catalogExerciseId;
  if (!catalogId) throw new Error("Could not link approved exercise.");
  const exercise = await fetchCatalogExercise(catalogId);
  if (!exercise) throw new Error("Could not load approved exercise.");
  return { submission: formatSubmission(updated!), exercise };
}

export async function rejectExerciseSubmission(
  submissionId: number,
  adminUserId: string,
  reason?: string
) {
  if (submissionId < 0) {
    const catalogId = -submissionId;
    await query(
      `UPDATE exercise_catalog SET approval_status = 'rejected' WHERE id = $1`,
      [catalogId]
    );
    const exercise = await fetchCatalogExercise(catalogId);
    return {
      id: submissionId,
      submittedByUserId: "",
      submitterUsername: null,
      submitterDisplayName: null,
      name: exercise?.name ?? "Exercise",
      muscleGroup: exercise?.muscleGroup ?? "other",
      equipment: exercise?.equipment ?? null,
      defaultNotes: exercise?.defaultNotes ?? null,
      isBodyweight: exercise?.isBodyweight ?? false,
      status: "rejected",
      rejectionReason: reason?.slice(0, 200) ?? null,
      catalogExerciseId: catalogId,
      createdAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
    };
  }

  const row = await fetchSubmissionById(submissionId);
  if (!row) throw new Error("Submission not found.");
  if (row.status !== "pending") throw new Error("This submission was already reviewed.");

  if (row.catalogExerciseId) {
    await query(
      `UPDATE exercise_catalog SET approval_status = 'rejected' WHERE id = $1`,
      [row.catalogExerciseId]
    );
  }

  await query(
    `UPDATE exercise_submissions SET
       status = 'rejected',
       reviewed_by_user_id = $2,
       reviewed_at = NOW(),
       updated_at = NOW(),
       rejection_reason = $3
     WHERE id = $1`,
    [submissionId, adminUserId, reason?.slice(0, 200) ?? null]
  );

  const updated = await fetchSubmissionById(submissionId);
  if (!updated) throw new Error("Could not load submission.");
  return formatSubmission(updated);
}

export { isMissingTable };

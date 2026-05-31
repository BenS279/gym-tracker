import { query } from "../db.js";
import { ingredientFromCatalogRow } from "../lib/catalog-ingredient.js";
import { sanitizeFoodPayload } from "../lib/food-payload.js";

export interface SubmissionRow {
  id: number;
  submittedByUserId: string;
  submitterUsername?: string;
  submitterDisplayName?: string;
  name: string;
  kcalPer100g: string;
  proteinPer100g: string;
  carbsPer100g: string;
  fatPer100g: string;
  trackMode: string;
  gramsPerItem: string | null;
  itemLabel: string | null;
  status: string;
  rejectionReason: string | null;
  catalogIngredientId: number | null;
  createdAt: string;
  reviewedAt: string | null;
}

const SELECT_SUBMISSION = `SELECT s.id,
  s.submitted_by_user_id AS "submittedByUserId",
  u.username AS "submitterUsername",
  u.display_name AS "submitterDisplayName",
  s.name,
  s.kcal_per_100g AS "kcalPer100g",
  s.protein_per_100g AS "proteinPer100g",
  s.carbs_per_100g AS "carbsPer100g",
  s.fat_per_100g AS "fatPer100g",
  s.track_mode AS "trackMode",
  s.grams_per_item AS "gramsPerItem",
  s.item_label AS "itemLabel",
  s.status,
  s.rejection_reason AS "rejectionReason",
  s.catalog_ingredient_id AS "catalogIngredientId",
  s.created_at AS "createdAt",
  s.reviewed_at AS "reviewedAt"
FROM ingredient_submissions s
LEFT JOIN users u ON u.id = s.submitted_by_user_id`;

function isMissingTable(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "42P01"
  );
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

function formatSubmission(row: SubmissionRow) {
  return {
    id: row.id,
    submittedByUserId: row.submittedByUserId,
    submitterUsername: row.submitterUsername ?? null,
    submitterDisplayName: row.submitterDisplayName ?? null,
    name: row.name,
    kcalPer100g: Number(row.kcalPer100g),
    proteinPer100g: Number(row.proteinPer100g),
    carbsPer100g: Number(row.carbsPer100g),
    fatPer100g: Number(row.fatPer100g),
    trackMode: row.trackMode === "items" ? "items" : "grams",
    gramsPerItem: row.gramsPerItem != null ? Number(row.gramsPerItem) : null,
    itemLabel: row.itemLabel,
    status: row.status,
    rejectionReason: row.rejectionReason,
    catalogIngredientId: row.catalogIngredientId,
    createdAt: row.createdAt,
    reviewedAt: row.reviewedAt,
  };
}

async function catalogHasName(name: string): Promise<boolean> {
  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM ingredient_catalog WHERE LOWER(name) = LOWER($1)`,
    [name]
  );
  return Number(res.rows[0]?.c) > 0;
}

async function pendingSubmissionExists(name: string, userId: string): Promise<boolean> {
  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM ingredient_submissions
     WHERE status = 'pending' AND LOWER(name) = LOWER($1)
       AND submitted_by_user_id = $2`,
    [name, userId]
  );
  return Number(res.rows[0]?.c) > 0;
}

export async function submitIngredientForApproval(
  userId: string,
  body: Record<string, unknown>
) {
  const food = sanitizeFoodPayload(body, false);

  if (await catalogHasName(food.name)) {
    throw new Error("This food is already in the database. Search for it instead.");
  }
  if (await pendingSubmissionExists(food.name, userId)) {
    throw new Error("You already submitted this food and it is waiting for approval.");
  }

  try {
    const res = await query<{ id: number }>(
      `INSERT INTO ingredient_submissions (
         submitted_by_user_id, name,
         kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
         track_mode, grams_per_item, item_label, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending')
       RETURNING id`,
      [
        userId,
        food.name,
        food.kcalPer100g,
        food.proteinPer100g,
        food.carbsPer100g,
        food.fatPer100g,
        food.trackMode,
        food.gramsPerItem,
        food.itemLabel,
      ]
    );
    const id = res.rows[0]?.id;
    if (!id) throw new Error("Could not save submission.");
    const row = await fetchSubmissionById(id);
    if (!row) throw new Error("Could not load submission.");
    return formatSubmission(row);
  } catch (err) {
    if (isMissingTable(err)) {
      throw new Error(
        "Food submissions are not set up yet. Ask your coach to run the latest database migration."
      );
    }
    throw err;
  }
}

export async function fetchSubmissionById(id: number): Promise<SubmissionRow | null> {
  const res = await query<SubmissionRow>(`${SELECT_SUBMISSION} WHERE s.id = $1 LIMIT 1`, [id]);
  return res.rows[0] ?? null;
}

export async function listSubmissionsForAdmin(status = "pending"): Promise<ReturnType<typeof formatSubmission>[]> {
  const res = await query<SubmissionRow>(
    `${SELECT_SUBMISSION}
     WHERE s.status = $1
     ORDER BY s.created_at ASC`,
    [status]
  );
  return res.rows.map(formatSubmission);
}

export async function approveSubmission(
  submissionId: number,
  adminUserId: string
): Promise<{ submission: ReturnType<typeof formatSubmission>; ingredient: ReturnType<typeof ingredientFromCatalogRow> }> {
  const row = await fetchSubmissionById(submissionId);
  if (!row) throw new Error("Submission not found.");
  if (row.status !== "pending") throw new Error("This submission was already reviewed.");

  if (await catalogHasName(row.name)) {
    await query(
      `UPDATE ingredient_submissions SET
         status = 'approved',
         reviewed_by_user_id = $2,
         reviewed_at = NOW(),
         updated_at = NOW(),
         catalog_ingredient_id = (
           SELECT id FROM ingredient_catalog WHERE LOWER(name) = LOWER($3) LIMIT 1
         )
       WHERE id = $1`,
      [submissionId, adminUserId, row.name]
    );
    const updated = await fetchSubmissionById(submissionId);
    const catalogId = updated?.catalogIngredientId;
    if (!catalogId) throw new Error("Food exists but could not link submission.");
    const ingRes = await query(
      `SELECT id, name, kcal_per_100g AS "kcalPer100g", protein_per_100g AS "proteinPer100g",
              carbs_per_100g AS "carbsPer100g", fat_per_100g AS "fatPer100g",
              track_mode AS "trackMode", grams_per_item AS "gramsPerItem", item_label AS "itemLabel"
       FROM ingredient_catalog WHERE id = $1`,
      [catalogId]
    );
    const ingredient = ingredientFromCatalogRow(ingRes.rows[0] as never);
    return { submission: formatSubmission(updated!), ingredient };
  }

  const insert = await query<{ id: number }>(
    `INSERT INTO ingredient_catalog (
       name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
       track_mode, grams_per_item, item_label
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      row.name,
      row.kcalPer100g,
      row.proteinPer100g,
      row.carbsPer100g,
      row.fatPer100g,
      row.trackMode,
      row.gramsPerItem,
      row.itemLabel,
    ]
  );
  const catalogId = insert.rows[0]?.id;
  if (!catalogId) throw new Error("Could not add food to catalog.");

  await query(
    `UPDATE ingredient_submissions SET
       status = 'approved',
       reviewed_by_user_id = $2,
       reviewed_at = NOW(),
       updated_at = NOW(),
       catalog_ingredient_id = $3
     WHERE id = $1`,
    [submissionId, adminUserId, catalogId]
  );

  const updated = await fetchSubmissionById(submissionId);
  const ingRes = await query(
    `SELECT id, name, kcal_per_100g AS "kcalPer100g", protein_per_100g AS "proteinPer100g",
            carbs_per_100g AS "carbsPer100g", fat_per_100g AS "fatPer100g",
            track_mode AS "trackMode", grams_per_item AS "gramsPerItem", item_label AS "itemLabel"
     FROM ingredient_catalog WHERE id = $1`,
    [catalogId]
  );
  return {
    submission: formatSubmission(updated!),
    ingredient: ingredientFromCatalogRow(ingRes.rows[0] as never),
  };
}

export async function rejectSubmission(
  submissionId: number,
  adminUserId: string,
  reason?: string
): Promise<ReturnType<typeof formatSubmission>> {
  const row = await fetchSubmissionById(submissionId);
  if (!row) throw new Error("Submission not found.");
  if (row.status !== "pending") throw new Error("This submission was already reviewed.");

  await query(
    `UPDATE ingredient_submissions SET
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

export { isMissingTable, isUniqueViolation };

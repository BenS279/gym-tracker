import { getPool, query } from "../db.js";
import { ingredientFromCatalogRow } from "../lib/catalog-ingredient.js";
import { sanitizeFoodPayload } from "../lib/food-payload.js";
import {
  ingredientCatalogHasApprovalColumns,
  ingredientSubmissionsTableExists,
} from "../lib/db-schema.js";
import { ensureIngredientFoodSchema } from "../lib/ensure-catalog-approval-schema.js";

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

const CATALOG_SELECT_BASE = `SELECT id, name, kcal_per_100g AS "kcalPer100g", protein_per_100g AS "proteinPer100g",
  carbs_per_100g AS "carbsPer100g", fat_per_100g AS "fatPer100g",
  track_mode AS "trackMode", grams_per_item AS "gramsPerItem", item_label AS "itemLabel"`;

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

async function fetchCatalogIngredient(id: number) {
  const hasApproval = await ingredientCatalogHasApprovalColumns();
  const extra = hasApproval
    ? `, approval_status AS "approvalStatus", submitted_by_user_id AS "submittedByUserId"`
    : "";
  const res = await query(
    `${CATALOG_SELECT_BASE}${extra} FROM ingredient_catalog WHERE id = $1 LIMIT 1`,
    [id]
  );
  return res.rows[0] ? ingredientFromCatalogRow(res.rows[0] as never) : null;
}

/** Approved catalog entry, or same name already pending for this user. */
async function catalogBlocksNewSubmission(name: string, userId: string): Promise<string | null> {
  const hasApproval = await ingredientCatalogHasApprovalColumns();
  if (!hasApproval) {
    const existing = await query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM ingredient_catalog WHERE LOWER(name) = LOWER($1)`,
      [name]
    );
    if (Number(existing.rows[0]?.c) > 0) {
      return "This food is already in the database. Search for it instead.";
    }
    return null;
  }

  const approved = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM ingredient_catalog
     WHERE LOWER(name) = LOWER($1) AND approval_status = 'approved'`,
    [name]
  );
  if (Number(approved.rows[0]?.c) > 0) {
    return "This food is already in the database. Search for it instead.";
  }

  const otherPending = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM ingredient_catalog
     WHERE LOWER(name) = LOWER($1) AND approval_status = 'pending'
       AND submitted_by_user_id IS DISTINCT FROM $2`,
    [name, userId]
  );
  if (Number(otherPending.rows[0]?.c) > 0) {
    return "Someone else already submitted this food for approval.";
  }

  return null;
}

async function pendingSubmissionExists(name: string, userId: string): Promise<boolean> {
  if (!(await ingredientSubmissionsTableExists())) return false;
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
  await ensureIngredientFoodSchema();
  const food = sanitizeFoodPayload(body, false);

  const blockMsg = await catalogBlocksNewSubmission(food.name, userId);
  if (blockMsg) throw new Error(blockMsg);
  if (await pendingSubmissionExists(food.name, userId)) {
    throw new Error("You already submitted this food and it is waiting for approval.");
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const catalogRes = await client.query<{ id: number }>(
      `INSERT INTO ingredient_catalog (
         name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
         track_mode, grams_per_item, item_label, approval_status, submitted_by_user_id
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9)
       RETURNING id`,
      [
        food.name,
        food.kcalPer100g,
        food.proteinPer100g,
        food.carbsPer100g,
        food.fatPer100g,
        food.trackMode,
        food.gramsPerItem,
        food.itemLabel,
        userId,
      ]
    );
    const catalogId = catalogRes.rows[0]?.id;
    if (!catalogId) throw new Error("Could not create food for your meal plan.");

    const subRes = await client.query<{ id: number }>(
      `INSERT INTO ingredient_submissions (
         submitted_by_user_id, name,
         kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
         track_mode, grams_per_item, item_label, status, catalog_ingredient_id
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', $10)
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
        catalogId,
      ]
    );
    const submissionId = subRes.rows[0]?.id;
    if (!submissionId) throw new Error("Could not save submission.");

    await client.query("COMMIT");

    const row = await fetchSubmissionById(submissionId);
    if (!row) throw new Error("Could not load submission.");
    const ingredient = await fetchCatalogIngredient(catalogId);
    return {
      submission: formatSubmission(row),
      ingredient,
      message:
        "Food saved for your meals. You can use it now; it will appear for everyone after admin approval.",
    };
  } catch (err) {
    await client.query("ROLLBACK");
    if (isMissingTable(err)) {
      throw new Error(
        "Food submissions are not set up yet. Ask your coach to run the latest database migration."
      );
    }
    if (isUniqueViolation(err)) {
      throw new Error("That food name already exists in the database.");
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function fetchSubmissionById(id: number): Promise<SubmissionRow | null> {
  const res = await query<SubmissionRow>(`${SELECT_SUBMISSION} WHERE s.id = $1 LIMIT 1`, [id]);
  return res.rows[0] ?? null;
}

type OrphanIngredientRow = {
  catalogIngredientId: number;
  submittedByUserId: string;
  submitterUsername: string | null;
  submitterDisplayName: string | null;
  name: string;
  kcalPer100g: string;
  proteinPer100g: string;
  carbsPer100g: string;
  fatPer100g: string;
  trackMode: string;
  gramsPerItem: string | null;
  itemLabel: string | null;
  createdAt: string | Date;
};

export async function listSubmissionsForAdmin(status = "pending"): Promise<ReturnType<typeof formatSubmission>[]> {
  await ensureIngredientFoodSchema();

  let rows: ReturnType<typeof formatSubmission>[] = [];
  if (await ingredientSubmissionsTableExists()) {
    try {
      const res = await query<SubmissionRow>(
        `${SELECT_SUBMISSION}
         WHERE s.status = $1
         ORDER BY s.created_at ASC`,
        [status]
      );
      rows = res.rows.map(formatSubmission);
    } catch (err) {
      if (!isMissingTable(err)) throw err;
    }
  }

  if (status !== "pending" || !(await ingredientCatalogHasApprovalColumns())) {
    return rows;
  }

  const orphans = await query<OrphanIngredientRow>(
    `SELECT i.id AS "catalogIngredientId",
            COALESCE(i.submitted_by_user_id, '') AS "submittedByUserId",
            u.username AS "submitterUsername",
            u.display_name AS "submitterDisplayName",
            i.name,
            i.kcal_per_100g AS "kcalPer100g",
            i.protein_per_100g AS "proteinPer100g",
            i.carbs_per_100g AS "carbsPer100g",
            i.fat_per_100g AS "fatPer100g",
            i.track_mode AS "trackMode",
            i.grams_per_item AS "gramsPerItem",
            i.item_label AS "itemLabel",
            i.created_at AS "createdAt"
     FROM ingredient_catalog i
     LEFT JOIN users u ON u.id = i.submitted_by_user_id
     WHERE i.approval_status = 'pending'
       AND NOT EXISTS (
         SELECT 1 FROM ingredient_submissions s
         WHERE s.catalog_ingredient_id = i.id AND s.status = 'pending'
       )
     ORDER BY i.created_at ASC`
  );

  for (const row of orphans.rows) {
    rows.push({
      id: -row.catalogIngredientId,
      submittedByUserId: row.submittedByUserId || "unknown",
      submitterUsername: row.submitterUsername,
      submitterDisplayName: row.submitterDisplayName,
      name: row.name,
      kcalPer100g: Number(row.kcalPer100g),
      proteinPer100g: Number(row.proteinPer100g),
      carbsPer100g: Number(row.carbsPer100g),
      fatPer100g: Number(row.fatPer100g),
      trackMode: row.trackMode === "items" ? "items" : "grams",
      gramsPerItem: row.gramsPerItem != null ? Number(row.gramsPerItem) : null,
      itemLabel: row.itemLabel,
      status: "pending",
      rejectionReason: null,
      catalogIngredientId: row.catalogIngredientId,
      createdAt: String(row.createdAt),
      reviewedAt: null,
    });
  }

  return rows;
}

export async function approveSubmission(
  submissionId: number,
  adminUserId: string
): Promise<{ submission: ReturnType<typeof formatSubmission>; ingredient: ReturnType<typeof ingredientFromCatalogRow> }> {
  await ensureIngredientFoodSchema();
  if (submissionId < 0) {
    const catalogId = -submissionId;
    await query(
      `UPDATE ingredient_catalog SET approval_status = 'approved' WHERE id = $1`,
      [catalogId]
    );
    const ingredient = await fetchCatalogIngredient(catalogId);
    if (!ingredient) throw new Error("Could not load approved food.");
    return {
      submission: {
        id: submissionId,
        submittedByUserId: "",
        submitterUsername: null,
        submitterDisplayName: null,
        name: ingredient.name,
        kcalPer100g: ingredient.kcalPer100g,
        proteinPer100g: ingredient.proteinPer100g,
        carbsPer100g: ingredient.carbsPer100g,
        fatPer100g: ingredient.fatPer100g,
        trackMode: ingredient.trackMode,
        gramsPerItem: ingredient.gramsPerItem,
        itemLabel: ingredient.itemLabel,
        status: "approved",
        rejectionReason: null,
        catalogIngredientId: catalogId,
        createdAt: new Date().toISOString(),
        reviewedAt: new Date().toISOString(),
      },
      ingredient,
    };
  }

  const row = await fetchSubmissionById(submissionId);
  if (!row) throw new Error("Submission not found.");
  if (row.status !== "pending") throw new Error("This submission was already reviewed.");

  const existingCatalogId = row.catalogIngredientId;

  if (existingCatalogId) {
    const clash = await query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM ingredient_catalog
       WHERE LOWER(name) = LOWER($1) AND approval_status = 'approved' AND id <> $2`,
      [row.name, existingCatalogId]
    );
    if (Number(clash.rows[0]?.c) > 0) {
      throw new Error("An approved food with this name already exists.");
    }

    await query(
      `UPDATE ingredient_catalog SET approval_status = 'approved' WHERE id = $1`,
      [existingCatalogId]
    );
  } else {
    const blockMsg = await catalogBlocksNewSubmission(row.name, row.submittedByUserId);
    if (blockMsg && !blockMsg.includes("Someone else")) {
      throw new Error(blockMsg);
    }

    const insert = await query<{ id: number }>(
      `INSERT INTO ingredient_catalog (
         name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
         track_mode, grams_per_item, item_label, approval_status, submitted_by_user_id
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'approved', $9)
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
        row.submittedByUserId,
      ]
    );
    const newId = insert.rows[0]?.id;
    if (!newId) throw new Error("Could not add food to catalog.");
    await query(`UPDATE ingredient_submissions SET catalog_ingredient_id = $2 WHERE id = $1`, [
      submissionId,
      newId,
    ]);
  }

  await query(
    `UPDATE ingredient_submissions SET
       status = 'approved',
       reviewed_by_user_id = $2,
       reviewed_at = NOW(),
       updated_at = NOW()
     WHERE id = $1`,
    [submissionId, adminUserId]
  );

  const updated = await fetchSubmissionById(submissionId);
  const catalogId = updated?.catalogIngredientId;
  if (!catalogId) throw new Error("Could not link approved food.");
  const ingredient = await fetchCatalogIngredient(catalogId);
  if (!ingredient) throw new Error("Could not load approved food.");
  return { submission: formatSubmission(updated!), ingredient };
}

export async function rejectSubmission(
  submissionId: number,
  adminUserId: string,
  reason?: string
): Promise<ReturnType<typeof formatSubmission>> {
  await ensureIngredientFoodSchema();
  if (submissionId < 0) {
    const catalogId = -submissionId;
    await query(
      `UPDATE ingredient_catalog SET approval_status = 'rejected' WHERE id = $1`,
      [catalogId]
    );
    const ingredient = await fetchCatalogIngredient(catalogId);
    return {
      id: submissionId,
      submittedByUserId: "",
      submitterUsername: null,
      submitterDisplayName: null,
      name: ingredient?.name ?? "Food",
      kcalPer100g: ingredient?.kcalPer100g ?? 0,
      proteinPer100g: ingredient?.proteinPer100g ?? 0,
      carbsPer100g: ingredient?.carbsPer100g ?? 0,
      fatPer100g: ingredient?.fatPer100g ?? 0,
      trackMode: ingredient?.trackMode ?? "grams",
      gramsPerItem: ingredient?.gramsPerItem ?? null,
      itemLabel: ingredient?.itemLabel ?? null,
      status: "rejected",
      rejectionReason: reason?.slice(0, 200) ?? null,
      catalogIngredientId: catalogId,
      createdAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
    };
  }

  const row = await fetchSubmissionById(submissionId);
  if (!row) throw new Error("Submission not found.");
  if (row.status !== "pending") throw new Error("This submission was already reviewed.");

  if (row.catalogIngredientId) {
    await query(
      `UPDATE ingredient_catalog SET approval_status = 'rejected' WHERE id = $1`,
      [row.catalogIngredientId]
    );
  }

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

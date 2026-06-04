import { query } from "../db.js";
import { catalogVisibilityClause } from "./catalog-visibility.js";
import { ingredientCatalogHasApprovalColumns } from "./db-schema.js";

function isPgUndefinedColumn(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "42703"
  );
}

/** Ingredient ids the user may reference in meal plans (approved + own pending/rejected). */
export async function ingredientIdsAllowedForUser(
  ids: number[],
  userId: string,
  bypassCatalogChecks: boolean
): Promise<Set<number>> {
  if (ids.length === 0) return new Set();

  const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");

  if (bypassCatalogChecks) {
    const res = await query<{ id: number }>(
      `SELECT id FROM ingredient_catalog WHERE id IN (${placeholders})`,
      ids
    );
    return new Set(res.rows.map((r) => r.id));
  }

  const hasApproval = await ingredientCatalogHasApprovalColumns();

  try {
    if (!hasApproval) {
      const visIdx = ids.length + 1;
      const res = await query<{ id: number }>(
        `SELECT id FROM ingredient_catalog
         WHERE id IN (${placeholders})
           AND (user_id = $${visIdx} OR user_id IS NULL)`,
        [...ids, userId]
      );
      return new Set(res.rows.map((r) => r.id));
    }

    const visIdx = ids.length + 1;
    const res = await query<{ id: number }>(
      `SELECT id FROM ingredient_catalog
       WHERE id IN (${placeholders})
         AND (
           ${catalogVisibilityClause("", visIdx)}
           OR (approval_status = 'rejected' AND submitted_by_user_id = $${visIdx})
           OR (
             approval_status = 'pending'
             AND (submitted_by_user_id = $${visIdx} OR user_id = $${visIdx})
           )
         )`,
      [...ids, userId]
    );
    return new Set(res.rows.map((r) => r.id));
  } catch (err) {
    if (!isPgUndefinedColumn(err)) throw err;
    const visIdx = ids.length + 1;
    const res = await query<{ id: number }>(
      `SELECT id FROM ingredient_catalog
       WHERE id IN (${placeholders})
         AND (user_id = $${visIdx} OR user_id IS NULL)`,
      [...ids, userId]
    );
    return new Set(res.rows.map((r) => r.id));
  }
}

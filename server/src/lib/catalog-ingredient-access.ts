import { query } from "../db.js";
import { catalogVisibilityClause } from "./catalog-visibility.js";

/** Ingredient ids the user may reference in meal plans (approved + own pending/rejected). */
export async function ingredientIdsAllowedForUser(
  ids: number[],
  userId: string,
  isAdmin: boolean
): Promise<Set<number>> {
  if (ids.length === 0) return new Set();
  const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");

  if (isAdmin) {
    const res = await query<{ id: number }>(
      `SELECT id FROM ingredient_catalog WHERE id IN (${placeholders})`,
      ids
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
       )`,
    [...ids, userId]
  );
  return new Set(res.rows.map((r) => r.id));
}

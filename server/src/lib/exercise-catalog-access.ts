import { query } from "../db.js";
import { catalogVisibilityClause } from "./catalog-visibility.js";
import { exerciseCatalogHasApprovalColumns } from "./db-schema.js";

/** Exercise ids the user may reference in workout programs (approved + own pending/rejected). */
export async function exerciseIdsAllowedForUser(
  ids: number[],
  userId: string,
  isAdmin: boolean
): Promise<Set<number>> {
  if (ids.length === 0) return new Set();

  const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");
  const hasApproval = await exerciseCatalogHasApprovalColumns();

  if (!hasApproval) {
    if (isAdmin) {
      const res = await query<{ id: number }>(
        `SELECT id FROM exercise_catalog WHERE id IN (${placeholders})`,
        ids
      );
      return new Set(res.rows.map((r) => r.id));
    }
    const visIdx = ids.length + 1;
    const res = await query<{ id: number }>(
      `SELECT id FROM exercise_catalog
       WHERE id IN (${placeholders})
         AND (user_id = $${visIdx} OR user_id IS NULL)`,
      [...ids, userId]
    );
    return new Set(res.rows.map((r) => r.id));
  }

  if (isAdmin) {
    const res = await query<{ id: number }>(
      `SELECT id FROM exercise_catalog WHERE id IN (${placeholders})`,
      ids
    );
    return new Set(res.rows.map((r) => r.id));
  }

  const visIdx = ids.length + 1;
  const res = await query<{ id: number }>(
    `SELECT id FROM exercise_catalog
     WHERE id IN (${placeholders})
       AND (
         ${catalogVisibilityClause("", visIdx)}
         OR (approval_status = 'rejected' AND submitted_by_user_id = $${visIdx})
       )`,
    [...ids, userId]
  );
  return new Set(res.rows.map((r) => r.id));
}

export async function exerciseUsedInAnyProgram(exerciseId: number): Promise<boolean> {
  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM program_day_exercises WHERE exercise_id = $1`,
    [exerciseId]
  );
  return Number(res.rows[0]?.c) > 0;
}

/**
 * Who can see which ingredient_catalog rows in search, list, and meal saves.
 */

export type CatalogApprovalStatus = "approved" | "pending" | "rejected";

/** SQL fragment: alias optional, e.g. "c." */
export function catalogVisibilityClause(alias: string, paramIndex: number): string {
  const col = alias ? `${alias}.` : "";
  return `(
    ${col}approval_status = 'approved'
    OR (${col}approval_status = 'pending' AND ${col}submitted_by_user_id = $${paramIndex})
  )`;
}

export function catalogIsVisibleToUser(
  row: { approval_status?: string; submitted_by_user_id?: string | null },
  userId: string,
  isAdmin: boolean
): boolean {
  if (isAdmin) return true;
  const status = row.approval_status ?? "approved";
  if (status === "approved") return true;
  if (status === "pending" && row.submitted_by_user_id === userId) return true;
  return false;
}

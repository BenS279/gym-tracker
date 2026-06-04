import { query } from "../db.js";
import { ingredientCatalogHasApprovalColumns } from "./db-schema.js";

let ensured = false;

export async function ensureCatalogApprovalColumns(): Promise<void> {
  if (ensured) return;
  try {
    await query(
      `ALTER TABLE ingredient_catalog
         ADD COLUMN IF NOT EXISTS approval_status VARCHAR(16) NOT NULL DEFAULT 'approved'`
    );
    await query(
      `ALTER TABLE ingredient_catalog
         ADD COLUMN IF NOT EXISTS submitted_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL`
    );
  } catch {
    // Migration 012 may not be applied yet
  }
  if (await ingredientCatalogHasApprovalColumns()) {
    ensured = true;
  }
}

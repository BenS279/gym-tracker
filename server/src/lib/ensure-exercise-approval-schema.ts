import { query } from "../db.js";
import { exerciseCatalogHasApprovalColumns } from "./db-schema.js";

let ensured = false;

export async function ensureExerciseApprovalColumns(): Promise<void> {
  if (ensured) return;
  try {
    await query(
      `ALTER TABLE exercise_catalog
         ADD COLUMN IF NOT EXISTS approval_status VARCHAR(16) NOT NULL DEFAULT 'approved'`
    );
    await query(
      `ALTER TABLE exercise_catalog
         ADD COLUMN IF NOT EXISTS submitted_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL`
    );
  } catch {
    // Migration 013 may not be applied yet
  }
  if (await exerciseCatalogHasApprovalColumns()) {
    ensured = true;
  }
}

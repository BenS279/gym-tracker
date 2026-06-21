import { query } from "../db.js";
import { mealTemplatesTableExists } from "./db-schema.js";

let ensureAttempted = false;

/** Create meal_templates when migration 007 has not been applied yet. */
export async function ensureMealTemplatesSchema(): Promise<boolean> {
  if (ensureAttempted && (await mealTemplatesTableExists())) {
    return true;
  }
  ensureAttempted = true;

  try {
    await query(
      `CREATE TABLE IF NOT EXISTS meal_templates (
         user_id VARCHAR(64) NOT NULL PRIMARY KEY,
         templates_json JSONB NOT NULL DEFAULT '[]'::jsonb,
         updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
       )`
    );
    try {
      await query(`DROP TRIGGER IF EXISTS trg_meal_templates_updated_at ON meal_templates`);
      await query(
        `CREATE TRIGGER trg_meal_templates_updated_at
           BEFORE UPDATE ON meal_templates
           FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at()`
      );
    } catch {
      /* updated_at trigger is optional if gym_tracker_set_updated_at is missing */
    }
  } catch {
    return false;
  }

  return mealTemplatesTableExists();
}

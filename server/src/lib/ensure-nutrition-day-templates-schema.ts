import { query } from "../db.js";
import { nutritionDayTemplatesTableExists } from "./db-schema.js";

let ensureAttempted = false;

/** Create nutrition_day_templates when migration 040 has not been applied yet. */
export async function ensureNutritionDayTemplatesSchema(): Promise<boolean> {
  if (ensureAttempted && (await nutritionDayTemplatesTableExists())) {
    return true;
  }
  ensureAttempted = true;

  try {
    await query(
      `CREATE TABLE IF NOT EXISTS nutrition_day_templates (
         user_id VARCHAR(64) NOT NULL PRIMARY KEY,
         templates_json JSONB NOT NULL DEFAULT '[]'::jsonb,
         updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
       )`
    );
    try {
      await query(
        `DROP TRIGGER IF EXISTS trg_nutrition_day_templates_updated_at ON nutrition_day_templates`
      );
      await query(
        `CREATE TRIGGER trg_nutrition_day_templates_updated_at
           BEFORE UPDATE ON nutrition_day_templates
           FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at()`
      );
    } catch {
      /* updated_at trigger is optional if gym_tracker_set_updated_at is missing */
    }
  } catch {
    return false;
  }

  return nutritionDayTemplatesTableExists();
}

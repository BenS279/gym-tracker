import { query } from "../db.js";

let ready: Promise<void> | null = null;

export function ensureIngredientCatalogFoodCode(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const res = await query<{ exists: boolean }>(
        `SELECT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = 'ingredient_catalog'
             AND column_name = 'food_code'
         ) AS exists`
      );
      if (res.rows[0]?.exists) return;
      await query(`ALTER TABLE ingredient_catalog ADD COLUMN IF NOT EXISTS food_code VARCHAR(40)`);
      await query(
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_ingredient_catalog_food_code
         ON ingredient_catalog (food_code) WHERE food_code IS NOT NULL`
      );
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

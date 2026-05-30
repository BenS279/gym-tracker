-- Link shared catalog rows to reference sources (e.g. off:5000112548167) for deduplication.

ALTER TABLE ingredient_catalog
  ADD COLUMN IF NOT EXISTS food_code VARCHAR(40);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ingredient_catalog_food_code
  ON ingredient_catalog (food_code)
  WHERE food_code IS NOT NULL;

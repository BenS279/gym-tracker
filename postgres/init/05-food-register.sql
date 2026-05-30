-- UK food reference catalog (CoFID + optional imports). Search here; copy rows into ingredient_catalog on import.

CREATE TABLE IF NOT EXISTS food_register (
  food_code VARCHAR(40) PRIMARY KEY,
  source VARCHAR(16) NOT NULL DEFAULT 'cofid',
  name VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT '',
  kcal_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  protein_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  carbs_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  fat_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  search_text TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_food_register_fts ON food_register
  USING gin(to_tsvector('english', search_text));

CREATE INDEX IF NOT EXISTS idx_food_register_name_lower ON food_register (LOWER(name));

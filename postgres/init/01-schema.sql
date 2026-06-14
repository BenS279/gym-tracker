-- Gym Tracker — core PostgreSQL schema (fresh install)
-- Applied automatically via Docker init or: npm run db:setup

BEGIN;

CREATE OR REPLACE FUNCTION gym_tracker_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS daily_log (
  user_id VARCHAR(64) NOT NULL,
  date DATE NOT NULL,
  weight_kg NUMERIC(6,2),
  steps INTEGER,
  cardio_calories NUMERIC(8,2),
  trained_today BOOLEAN,
  offplan_meal VARCHAR(255),
  daily_energy SMALLINT,
  notes TEXT,
  custom_fields_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, date)
);

CREATE INDEX IF NOT EXISTS idx_daily_log_user_date ON daily_log (user_id, date DESC);

CREATE TABLE IF NOT EXISTS daily_nutrition_log (
  user_id VARCHAR(64) NOT NULL,
  date DATE NOT NULL,
  meals_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  target_plan VARCHAR(16) NOT NULL DEFAULT 'training',
  notes TEXT,
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, date)
);

CREATE INDEX IF NOT EXISTS idx_daily_nutrition_log_user_date
  ON daily_nutrition_log (user_id, date DESC);

CREATE TABLE IF NOT EXISTS training_day_meals (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  meals_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rest_day_meals (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  meals_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ingredient_catalog (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  kcal_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  protein_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  carbs_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  fat_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  track_mode VARCHAR(8) NOT NULL DEFAULT 'grams',
  grams_per_item NUMERIC(8,2),
  item_label VARCHAR(40),
  food_code VARCHAR(40),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ingredient_catalog_food_code
  ON ingredient_catalog (food_code)
  WHERE food_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS supplements (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  supplements_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS check_in_form (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  fields_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cardio_targets (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  targets_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_theme (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  theme_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coaching_roadmap (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  roadmap_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'daily_log',
    'daily_nutrition_log',
    'training_day_meals',
    'rest_day_meals',
    'ingredient_catalog',
    'supplements',
    'check_in_form',
    'cardio_targets',
    'app_theme',
    'coaching_roadmap'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON %I', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON %I
       FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at()',
      t, t
    );
  END LOOP;
END $$;

INSERT INTO ingredient_catalog (name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g)
VALUES
  ('Quaker Rolled Oats', 389, 16.9, 66.3, 6.9),
  ('Per4m Protein Powder', 390, 78, 8, 6),
  ('Tesco Clear Honey', 304, 0.3, 82.4, 0),
  ('Almond Milk', 13, 0.4, 0.3, 1.1),
  ('Lindt 70% Dark Chocolate', 579, 7.8, 45.9, 42.6),
  ('Chicken Breast', 165, 31, 0, 3.6),
  ('White Rice (Cooked)', 130, 2.7, 28.2, 0.3),
  ('Greek Yogurt 0%', 59, 10.3, 3.6, 0.4),
  ('Banana', 89, 1.1, 22.8, 0.3),
  ('Egg (Whole)', 143, 12.6, 0.7, 9.5),
  ('Egg Whites', 52, 10.9, 0.7, 0.2),
  ('Peanut Butter', 588, 25, 20, 50)
ON CONFLICT (name) DO UPDATE SET
  kcal_per_100g = EXCLUDED.kcal_per_100g,
  protein_per_100g = EXCLUDED.protein_per_100g,
  carbs_per_100g = EXCLUDED.carbs_per_100g,
  fat_per_100g = EXCLUDED.fat_per_100g,
  updated_at = NOW();

COMMIT;

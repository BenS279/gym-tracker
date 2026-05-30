-- Remove gym categories from workout system
BEGIN;

ALTER TABLE IF EXISTS exercise_catalog
  DROP CONSTRAINT IF EXISTS exercise_catalog_category_id_fkey;

DROP INDEX IF EXISTS idx_exercises_user_gym;

ALTER TABLE IF EXISTS exercise_catalog
  DROP COLUMN IF EXISTS category_id;

ALTER TABLE IF EXISTS workout_programs
  DROP CONSTRAINT IF EXISTS workout_programs_category_id_fkey;

DROP INDEX IF EXISTS idx_workout_programs_user_category;

ALTER TABLE IF EXISTS workout_programs
  DROP COLUMN IF EXISTS category_id;

DROP TRIGGER IF EXISTS trg_workout_categories_updated_at ON workout_categories;
DROP TABLE IF EXISTS workout_categories;

COMMIT;

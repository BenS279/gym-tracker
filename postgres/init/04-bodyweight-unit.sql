-- Bodyweight unit preference (lift weight unit already on weight_unit column)
BEGIN;

ALTER TABLE workout_preferences
  ADD COLUMN IF NOT EXISTS bodyweight_unit VARCHAR(8) NOT NULL DEFAULT 'kg';

ALTER TABLE workout_preferences
  DROP CONSTRAINT IF EXISTS chk_bodyweight_unit;

ALTER TABLE workout_preferences
  ADD CONSTRAINT chk_bodyweight_unit
  CHECK (bodyweight_unit IN ('kg', 'lbs', 'stone'));

COMMIT;

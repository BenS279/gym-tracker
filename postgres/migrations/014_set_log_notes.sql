-- Per-set notes during active workouts
BEGIN;

ALTER TABLE set_logs
  ADD COLUMN IF NOT EXISTS notes TEXT;

COMMIT;

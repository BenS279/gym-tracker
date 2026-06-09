-- Coach review tracking for weekly check-ins; Monday default check-in day.
BEGIN;

ALTER TABLE weekly_check_in
  ADD COLUMN IF NOT EXISTS coach_reviewed_at TIMESTAMPTZ;

ALTER TABLE coach_clients
  ALTER COLUMN weekly_check_in_day SET DEFAULT 1;

COMMIT;

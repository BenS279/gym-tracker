-- Per-client weekly check-in day (0=Sunday … 6=Saturday)
BEGIN;

ALTER TABLE coach_clients
  ADD COLUMN IF NOT EXISTS weekly_check_in_day SMALLINT NOT NULL DEFAULT 0;

ALTER TABLE coach_clients
  DROP CONSTRAINT IF EXISTS chk_coach_clients_weekly_check_in_day;

ALTER TABLE coach_clients
  ADD CONSTRAINT chk_coach_clients_weekly_check_in_day
  CHECK (weekly_check_in_day >= 0 AND weekly_check_in_day <= 6);

UPDATE coach_clients cc
SET weekly_check_in_day = t.weekly_check_in_day
FROM check_in_form_templates t
WHERE t.id = 1
  AND EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'check_in_form_templates'
  );

COMMIT;

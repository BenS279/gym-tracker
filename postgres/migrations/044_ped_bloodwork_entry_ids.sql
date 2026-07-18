BEGIN;

ALTER TABLE ped_bloodwork_log ADD COLUMN IF NOT EXISTS id BIGSERIAL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'ped_bloodwork_log'::regclass
      AND contype = 'p'
      AND pg_get_constraintdef(oid) LIKE '%user_id%'
  ) THEN
    ALTER TABLE ped_bloodwork_log DROP CONSTRAINT ped_bloodwork_log_pkey;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'ped_bloodwork_log'::regclass
      AND contype = 'p'
      AND conname = 'ped_bloodwork_log_pkey'
  ) THEN
    ALTER TABLE ped_bloodwork_log ADD PRIMARY KEY (id);
  END IF;
END $$;

DROP INDEX IF EXISTS idx_ped_bloodwork_log_user_date;
CREATE INDEX IF NOT EXISTS idx_ped_bloodwork_log_user_date
  ON ped_bloodwork_log (user_id, date DESC, id DESC);

COMMIT;

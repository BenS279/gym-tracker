BEGIN;

CREATE TABLE IF NOT EXISTS ped_bloodwork_log (
  user_id VARCHAR(64) NOT NULL,
  date DATE NOT NULL,
  entry_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, date)
);

CREATE INDEX IF NOT EXISTS idx_ped_bloodwork_log_user_date
  ON ped_bloodwork_log (user_id, date DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_ped_bloodwork_log_updated_at'
  ) THEN
    CREATE TRIGGER trg_ped_bloodwork_log_updated_at
      BEFORE UPDATE ON ped_bloodwork_log
      FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();
  END IF;
END $$;

COMMIT;

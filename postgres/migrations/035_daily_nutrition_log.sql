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

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_daily_nutrition_log_updated_at'
  ) THEN
    CREATE TRIGGER trg_daily_nutrition_log_updated_at
      BEFORE UPDATE ON daily_nutrition_log
      FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();
  END IF;
END $$;

BEGIN;

CREATE TABLE IF NOT EXISTS coach_resources (
  coach_id VARCHAR(64) NOT NULL PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  resources_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS body_measurements_log (
  user_id VARCHAR(64) NOT NULL,
  date DATE NOT NULL,
  measurements_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, date)
);

CREATE INDEX IF NOT EXISTS idx_body_measurements_log_user_date
  ON body_measurements_log (user_id, date DESC);

CREATE TABLE IF NOT EXISTS coach_challenges (
  id BIGSERIAL PRIMARY KEY,
  coach_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL,
  description TEXT,
  goal_type VARCHAR(32) NOT NULL DEFAULT 'check_ins',
  goal_target INTEGER NOT NULL DEFAULT 7,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_coach_challenges_dates CHECK (end_date >= start_date),
  CONSTRAINT chk_coach_challenges_goal_target CHECK (goal_target >= 1 AND goal_target <= 365)
);

CREATE INDEX IF NOT EXISTS idx_coach_challenges_coach_active
  ON coach_challenges (coach_id, active, start_date DESC);

CREATE TABLE IF NOT EXISTS coach_challenge_enrollments (
  challenge_id BIGINT NOT NULL REFERENCES coach_challenges (id) ON DELETE CASCADE,
  client_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (challenge_id, client_id)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_coach_resources_updated_at'
  ) THEN
    CREATE TRIGGER trg_coach_resources_updated_at
      BEFORE UPDATE ON coach_resources
      FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_body_measurements_log_updated_at'
  ) THEN
    CREATE TRIGGER trg_body_measurements_log_updated_at
      BEFORE UPDATE ON body_measurements_log
      FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();
  END IF;
END $$;

COMMIT;

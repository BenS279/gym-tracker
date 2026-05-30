-- Auth users + migrate legacy single-user data to dev
BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

-- Move all existing app data from the legacy default user to dev
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'daily_log',
    'training_day_meals',
    'supplements',
    'check_in_form',
    'cardio_targets',
    'app_theme',
    'coaching_roadmap',
    'exercise_catalog',
    'workout_programs',
    'workout_preferences',
    'workout_sessions'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'user_id'
    ) THEN
      EXECUTE format(
        'UPDATE %I SET user_id = %L WHERE user_id = %L',
        tbl, 'dev', 'default'
      );
    END IF;
  END LOOP;
END $$;

-- Test users (passwords: dev123 / ben123)
INSERT INTO users (id, username, display_name, password_hash) VALUES
(
  'dev',
  'dev',
  'Dev User',
  'd15d5bd74d28b9bbbbb0f94786097115:11fab5607296d9a560dec828eb2875170cdad7f72c4374bb296ef9f3ef8d7ac685c5ad8b9cf5c325ef51c86dcb2b05af62228ce429f1d277298c0744f9566d65'
),
(
  'ben',
  'ben',
  'Ben',
  '7cb769095eeaf9ffc257220341f2fe66:a75d1b618c28e92759afe186019289407f0989b4f4caedff213c86c77df2eb1da8949afb01e2d06056f2b7ddcf4198a56cf8d331b92ecf492302ef34eca97304'
)
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  display_name = EXCLUDED.display_name,
  password_hash = EXCLUDED.password_hash,
  updated_at = NOW();

COMMIT;

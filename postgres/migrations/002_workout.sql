-- Workout programs schema (run on existing DBs: psql -U gym -d gym_tracker -f postgres/migrations/002_workout.sql)
BEGIN;

CREATE TABLE IF NOT EXISTS exercise_catalog (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  muscle_group VARCHAR(64) NOT NULL,
  equipment VARCHAR(64),
  default_notes TEXT,
  is_bodyweight BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exercises_user_muscle
  ON exercise_catalog (user_id, muscle_group);

CREATE TABLE IF NOT EXISTS workout_programs (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_program_per_user
  ON workout_programs (user_id) WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_workout_programs_user
  ON workout_programs (user_id, name);

CREATE TABLE IF NOT EXISTS program_days (
  id SERIAL PRIMARY KEY,
  program_id INTEGER NOT NULL REFERENCES workout_programs (id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  day_type VARCHAR(16) NOT NULL DEFAULT 'workout',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_program_day_type CHECK (day_type IN ('workout', 'rest'))
);

CREATE INDEX IF NOT EXISTS idx_program_days_program_order
  ON program_days (program_id, sort_order);

CREATE TABLE IF NOT EXISTS program_day_exercises (
  id SERIAL PRIMARY KEY,
  program_day_id INTEGER NOT NULL REFERENCES program_days (id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercise_catalog (id) ON DELETE RESTRICT,
  rest_seconds INTEGER NOT NULL DEFAULT 90,
  sort_order INTEGER NOT NULL DEFAULT 0,
  notes_template TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_program_day_exercises_day
  ON program_day_exercises (program_day_id, sort_order);

CREATE TABLE IF NOT EXISTS prescribed_sets (
  id SERIAL PRIMARY KEY,
  program_day_exercise_id INTEGER NOT NULL REFERENCES program_day_exercises (id) ON DELETE CASCADE,
  set_number SMALLINT NOT NULL,
  rep_min SMALLINT NOT NULL,
  rep_max SMALLINT NOT NULL,
  UNIQUE (program_day_exercise_id, set_number)
);

CREATE TABLE IF NOT EXISTS workout_preferences (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  weight_unit VARCHAR(8) NOT NULL DEFAULT 'kg',
  active_program_id INTEGER REFERENCES workout_programs (id) ON DELETE SET NULL,
  default_rest_seconds INTEGER NOT NULL DEFAULT 90,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_weight_unit CHECK (weight_unit IN ('kg', 'lbs'))
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  program_id INTEGER NOT NULL REFERENCES workout_programs (id) ON DELETE CASCADE,
  program_day_id INTEGER NOT NULL REFERENCES program_days (id) ON DELETE CASCADE,
  status VARCHAR(16) NOT NULL DEFAULT 'in_progress',
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  last_saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  session_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_session_status CHECK (status IN ('in_progress', 'completed', 'abandoned'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_user_in_progress
  ON workout_sessions (user_id) WHERE status = 'in_progress';

CREATE INDEX IF NOT EXISTS idx_sessions_user_day_completed
  ON workout_sessions (user_id, program_day_id, completed_at DESC)
  WHERE status = 'completed';

CREATE TABLE IF NOT EXISTS session_exercises (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES workout_sessions (id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercise_catalog (id) ON DELETE RESTRICT,
  program_day_exercise_id INTEGER REFERENCES program_day_exercises (id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_exercises_session
  ON session_exercises (session_id, sort_order);

CREATE TABLE IF NOT EXISTS set_logs (
  id SERIAL PRIMARY KEY,
  session_exercise_id INTEGER NOT NULL REFERENCES session_exercises (id) ON DELETE CASCADE,
  set_number SMALLINT NOT NULL,
  weight_kg NUMERIC(8, 2),
  reps SMALLINT,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_exercise_id, set_number)
);

CREATE INDEX IF NOT EXISTS idx_set_logs_session_exercise
  ON set_logs (session_exercise_id, set_number);

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'exercise_catalog',
    'workout_programs',
    'program_days',
    'program_day_exercises',
    'workout_preferences',
    'workout_sessions',
    'session_exercises',
    'set_logs'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON %I', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON %I
       FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at()',
      t, t
    );
  END LOOP;
END $$;

COMMIT;

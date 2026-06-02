-- Shared exercise catalog with member submissions (mirrors ingredient_catalog approval flow).

ALTER TABLE exercise_catalog
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(16) NOT NULL DEFAULT 'approved';

ALTER TABLE exercise_catalog
  ADD COLUMN IF NOT EXISTS submitted_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL;

UPDATE exercise_catalog SET approval_status = 'approved' WHERE approval_status IS NULL;

-- Legacy per-user rows become shared approved catalog entries.
ALTER TABLE exercise_catalog ALTER COLUMN user_id DROP NOT NULL;
UPDATE exercise_catalog SET user_id = NULL WHERE approval_status = 'approved';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'exercise_catalog_approval_status_check'
  ) THEN
    ALTER TABLE exercise_catalog
      ADD CONSTRAINT exercise_catalog_approval_status_check
      CHECK (approval_status IN ('approved', 'pending', 'rejected'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_exercise_catalog_approval_status
  ON exercise_catalog (approval_status);

CREATE INDEX IF NOT EXISTS idx_exercise_catalog_muscle
  ON exercise_catalog (muscle_group);

CREATE TABLE IF NOT EXISTS exercise_submissions (
  id SERIAL PRIMARY KEY,
  submitted_by_user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  muscle_group VARCHAR(64) NOT NULL,
  equipment VARCHAR(64),
  default_notes TEXT,
  is_bodyweight BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  reviewed_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  rejection_reason VARCHAR(200),
  catalog_exercise_id INTEGER REFERENCES exercise_catalog(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT exercise_submissions_status_check CHECK (status IN ('pending', 'approved', 'rejected'))
);

CREATE INDEX IF NOT EXISTS idx_exercise_submissions_status
  ON exercise_submissions (status) WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_exercise_submissions_user
  ON exercise_submissions (submitted_by_user_id);

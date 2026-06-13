-- Coach invite code for client self-signup (one code per coach account)
BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS coach_code VARCHAR(24);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_coach_code_upper
  ON users (UPPER(coach_code))
  WHERE coach_code IS NOT NULL;

COMMIT;

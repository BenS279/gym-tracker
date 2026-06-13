-- Optional email address for account recovery and signup (Phase 1)
BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email VARCHAR(254);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
  ON users (LOWER(email))
  WHERE email IS NOT NULL;

COMMIT;

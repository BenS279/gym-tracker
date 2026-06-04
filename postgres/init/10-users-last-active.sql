-- Last app activity timestamp (member/coach API usage)
BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

COMMIT;

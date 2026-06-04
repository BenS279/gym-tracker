-- Track last authenticated app/API activity (throttled updates on the server)
BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

COMMIT;

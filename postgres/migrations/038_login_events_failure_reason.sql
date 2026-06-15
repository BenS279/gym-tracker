-- Record why a login attempt failed (admin diagnostics)
BEGIN;

ALTER TABLE login_events
  ADD COLUMN IF NOT EXISTS failure_reason VARCHAR(64);

CREATE INDEX IF NOT EXISTS idx_login_events_user_failed
  ON login_events (user_id, created_at DESC)
  WHERE success = FALSE;

COMMIT;

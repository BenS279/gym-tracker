-- Per-coach automated email template customisation
BEGIN;

CREATE TABLE IF NOT EXISTS coach_email_settings (
  coach_id VARCHAR(64) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  settings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_coach_email_settings_updated_at ON coach_email_settings;
CREATE TRIGGER trg_coach_email_settings_updated_at
  BEFORE UPDATE ON coach_email_settings
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

COMMIT;

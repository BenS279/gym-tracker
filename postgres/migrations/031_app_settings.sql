-- Admin-managed platform settings (billing toggles, trial defaults)
BEGIN;

CREATE TABLE IF NOT EXISTS app_settings (
  key VARCHAR(64) PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_settings (key, value)
VALUES
  ('billing.global_enabled', 'false'),
  ('billing.checkout_enabled', 'false'),
  ('billing.default_trial_days', '30')
ON CONFLICT (key) DO NOTHING;

DROP TRIGGER IF EXISTS trg_app_settings_updated_at ON app_settings;
CREATE TRIGGER trg_app_settings_updated_at
  BEFORE UPDATE ON app_settings
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

COMMIT;

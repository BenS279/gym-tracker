-- Per-coach member app branding, layout, and module visibility
BEGIN;

CREATE TABLE IF NOT EXISTS coach_client_app_config (
  coach_id VARCHAR(64) NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_coach_client_app_config_updated_at ON coach_client_app_config;
CREATE TRIGGER trg_coach_client_app_config_updated_at
  BEFORE UPDATE ON coach_client_app_config
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

COMMIT;

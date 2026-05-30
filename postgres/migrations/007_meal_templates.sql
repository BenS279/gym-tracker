-- Per-user saved meal templates (ingredients + optional alternative).

CREATE TABLE IF NOT EXISTS meal_templates (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  templates_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_meal_templates_updated_at ON meal_templates;
CREATE TRIGGER trg_meal_templates_updated_at
  BEFORE UPDATE ON meal_templates
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

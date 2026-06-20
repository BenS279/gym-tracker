-- Coach / user saved full-day nutrition templates (training or rest day meals).

CREATE TABLE IF NOT EXISTS nutrition_day_templates (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  templates_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_nutrition_day_templates_updated_at ON nutrition_day_templates;
CREATE TRIGGER trg_nutrition_day_templates_updated_at
  BEFORE UPDATE ON nutrition_day_templates
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

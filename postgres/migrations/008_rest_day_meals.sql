-- Rest day meal plans (mirrors training_day_meals).

CREATE TABLE IF NOT EXISTS rest_day_meals (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  meals_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_rest_day_meals_updated_at ON rest_day_meals;
CREATE TRIGGER trg_rest_day_meals_updated_at
  BEFORE UPDATE ON rest_day_meals
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

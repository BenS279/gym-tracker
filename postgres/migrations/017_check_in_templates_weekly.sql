-- Shared coach check-in form templates + weekly member submissions.

CREATE TABLE IF NOT EXISTS check_in_form_templates (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  daily_fields_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  weekly_fields_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  weekly_check_in_day SMALLINT NOT NULL DEFAULT 0 CHECK (weekly_check_in_day >= 0 AND weekly_check_in_day <= 6),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO check_in_form_templates (id, daily_fields_json, weekly_fields_json, weekly_check_in_day)
VALUES (1, '[]'::jsonb, '[]'::jsonb, 0)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS weekly_check_in (
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  values_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  photos_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, week_start)
);

DROP TRIGGER IF EXISTS trg_check_in_form_templates_updated_at ON check_in_form_templates;
CREATE TRIGGER trg_check_in_form_templates_updated_at
  BEFORE UPDATE ON check_in_form_templates
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

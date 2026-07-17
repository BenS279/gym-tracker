-- Per-client check-in reminder notification settings (in-app feed).

ALTER TABLE coach_clients
  ADD COLUMN IF NOT EXISTS daily_check_in_reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS daily_check_in_reminder_time TIME NOT NULL DEFAULT '09:00',
  ADD COLUMN IF NOT EXISTS weekly_check_in_reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS weekly_check_in_reminder_time TIME NOT NULL DEFAULT '10:00';

CREATE TABLE IF NOT EXISTS check_in_reminder_sent (
  id BIGSERIAL PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reminder_type TEXT NOT NULL CHECK (reminder_type IN ('daily', 'weekly')),
  reminder_key DATE NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (client_id, reminder_type, reminder_key)
);

CREATE INDEX IF NOT EXISTS idx_check_in_reminder_sent_client
  ON check_in_reminder_sent (client_id, reminder_type, reminder_key);

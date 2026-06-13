-- Phase 6: profile photos, in-app messaging, notification feed
BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_data_url TEXT;

CREATE TABLE IF NOT EXISTS coach_messages (
  id BIGSERIAL PRIMARY KEY,
  coach_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  client_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  sender_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_coach_messages_body CHECK (
    char_length(body) >= 1 AND char_length(body) <= 4000
  )
);

CREATE INDEX IF NOT EXISTS idx_coach_messages_thread
  ON coach_messages (coach_id, client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_coach_messages_unread_client
  ON coach_messages (coach_id, client_id, sender_id)
  WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS user_notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link_path TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user
  ON user_notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_unread
  ON user_notifications (user_id)
  WHERE read_at IS NULL;

COMMIT;

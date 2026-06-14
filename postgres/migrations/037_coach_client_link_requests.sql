BEGIN;

CREATE TABLE IF NOT EXISTS coach_client_link_requests (
  id VARCHAR(32) NOT NULL PRIMARY KEY,
  coach_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  client_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL,
  coach_manages_plans BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  responded_at TIMESTAMPTZ,
  CONSTRAINT chk_coach_client_link_requests_status
    CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled', 'expired'))
);

CREATE INDEX IF NOT EXISTS idx_coach_client_link_requests_coach_pending
  ON coach_client_link_requests (coach_id, status)
  WHERE status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS idx_coach_client_link_requests_client_pending
  ON coach_client_link_requests (client_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_coach_client_link_requests_token_pending
  ON coach_client_link_requests (token_hash)
  WHERE status = 'pending';

COMMIT;

-- Coach–client assignments and plan-edit control
BEGIN;

CREATE TABLE IF NOT EXISTS coach_clients (
  coach_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  client_id VARCHAR(64) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  status VARCHAR(16) NOT NULL DEFAULT 'active',
  coach_manages_plans BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  PRIMARY KEY (client_id),
  CONSTRAINT chk_coach_clients_status CHECK (status IN ('active', 'paused', 'archived'))
);

CREATE INDEX IF NOT EXISTS idx_coach_clients_coach
  ON coach_clients (coach_id, status);

COMMIT;

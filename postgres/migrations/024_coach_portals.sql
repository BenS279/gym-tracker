-- Per-coach client portal subdomain (e.g. strivecoaching.yourpt.app)
BEGIN;

CREATE TABLE IF NOT EXISTS coach_portals (
  coach_id VARCHAR(64) NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  subdomain VARCHAR(32) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT coach_portals_subdomain_format CHECK (
    subdomain ~ '^[a-z0-9]([a-z0-9-]{1,30}[a-z0-9])?$'
  ),
  CONSTRAINT coach_portals_status_valid CHECK (status IN ('active', 'disabled'))
);

CREATE UNIQUE INDEX IF NOT EXISTS coach_portals_subdomain_lower_idx
  ON coach_portals (LOWER(subdomain));

DROP TRIGGER IF EXISTS trg_coach_portals_updated_at ON coach_portals;
CREATE TRIGGER trg_coach_portals_updated_at
  BEFORE UPDATE ON coach_portals
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

COMMIT;

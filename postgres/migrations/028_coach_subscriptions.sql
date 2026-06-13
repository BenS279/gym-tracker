-- Coach billing / subscription state (Stripe wired in a later phase)
BEGIN;

CREATE TABLE IF NOT EXISTS coach_subscriptions (
  coach_id VARCHAR(64) NOT NULL PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'complimentary',
  trial_ends_at TIMESTAMPTZ,
  billing_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  suspended_at TIMESTAMPTZ,
  suspended_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_coach_subscriptions_status CHECK (
    status IN ('trialing', 'active', 'complimentary', 'past_due', 'suspended', 'cancelled')
  )
);

DROP TRIGGER IF EXISTS trg_coach_subscriptions_updated_at ON coach_subscriptions;
CREATE TRIGGER trg_coach_subscriptions_updated_at
  BEFORE UPDATE ON coach_subscriptions
  FOR EACH ROW EXECUTE FUNCTION gym_tracker_set_updated_at();

COMMIT;

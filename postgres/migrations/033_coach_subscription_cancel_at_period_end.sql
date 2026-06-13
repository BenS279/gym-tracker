-- True when Stripe subscription is active but set to cancel at period end
BEGIN;

ALTER TABLE coach_subscriptions
  ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;

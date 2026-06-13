-- Stripe customer/subscription IDs for coach billing (Phase 5)
BEGIN;

ALTER TABLE coach_subscriptions
  ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS idx_coach_subscriptions_stripe_customer
  ON coach_subscriptions (stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_coach_subscriptions_stripe_subscription
  ON coach_subscriptions (stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;

COMMIT;

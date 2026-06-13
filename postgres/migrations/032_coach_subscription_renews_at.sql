-- Next billing period end from Stripe (shown as "Subscription renews on …")
BEGIN;

ALTER TABLE coach_subscriptions
  ADD COLUMN IF NOT EXISTS subscription_renews_at TIMESTAMPTZ;

COMMIT;

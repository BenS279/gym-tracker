-- Track automated billing reminder emails (avoid duplicate sends)
BEGIN;

ALTER TABLE coach_subscriptions
  ADD COLUMN IF NOT EXISTS trial_reminder_7d_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_reminder_1d_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_failed_email_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS past_due_notified_at TIMESTAMPTZ;

COMMIT;

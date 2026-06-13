# Historical migrations

These SQL files were used to upgrade databases during development. **Fresh installs should use `postgres/init/` instead** (applied automatically by Docker or via `npm run db:setup`).

| File | Purpose |
|------|---------|
| `002_workout.sql` | Added workout tables (now in `init/02-workout.sql`) |
| `003_remove_gym_categories.sql` | Removed deprecated category columns |
| `004_users_auth.sql` | Added users + migrated `default` → `dev` (one-time upgrade) |
| `008_rest_day_meals.sql` | Rest day meal plans table (mirrors `training_day_meals`) |
| `009_admin.sql` | User roles/status, `login_events`, `admin_audit_log` |
| `010_user_password_coach_role.sql` | `must_reset_password` column, `coach` role |
| `015_coach_clients.sql` | Coach–client links; `coach_manages_plans` locks member plan editing |
| `016_users_last_active_at.sql` | `users.last_active_at` for admin “last app activity” |
| `017_check_in_templates_weekly.sql` | Shared check-in form templates + `weekly_check_in` submissions |
| `018_coach_clients_weekly_check_in_day.sql` | Per-client `weekly_check_in_day` on `coach_clients` |
| `019_weekly_check_in_coach_reviewed.sql` | `coach_reviewed_at` on weekly check-ins; Monday default day |
| `020_check_in_form_template_defaults.sql` | Backfill empty daily/weekly shared form templates |
| `023_coach_client_app_config.sql` | Per-coach member app branding and layout |
| `024_coach_portals.sql` | Per-coach client portal subdomain (e.g. `slug.yourpt.app`) |
| `025_users_email.sql` | Optional `email` on users (signup, forgot password) |
| `026_password_reset_tokens.sql` | Token table for email password reset |
| `027_coach_code.sql` | Per-coach invite code for client self-signup |
| `028_coach_subscriptions.sql` | Coach billing/subscription state (portal access gate) |
| `029_stripe_billing.sql` | Stripe customer/subscription IDs on coach subscriptions |
| `030_phase6_avatar_messages_notifications.sql` | Profile photos, coach–client messages, notification feed |
| `031_app_settings.sql` | Admin-managed billing toggles (`app_settings`) |
| `032_coach_subscription_renews_at.sql` | Stripe billing period end (`subscription_renews_at`) |
| `033_coach_subscription_cancel_at_period_end.sql` | Pending cancellation at period end flag |
| `034_billing_email_tracking.sql` | Tracks sent billing reminder emails (trial, payment failed, past due) |

## Production upgrades (existing databases)

If the API was deployed before admin auth or password-reset work, apply pending migrations **once** against production `DATABASE_URL`:

```bash
cd server
export DATABASE_URL="postgresql://..."   # your production connection string
npm run db:migrate
```

All files in `postgres/migrations/` are **idempotent** (`IF NOT EXISTS`, `DROP CONSTRAINT IF EXISTS`) and safe to re-run.

Minimum for login + admin panel (if upgrading from `004_users_auth` only):

1. `009_admin.sql` — roles, status columns, login/audit tables
2. `010_user_password_coach_role.sql` — password reset flag, coach role

Or apply the full chain in order via `npm run db:migrate`.

For a new cloud database, run only `postgres/init/` via `npm run db:setup` — do not run `004_users_auth.sql` unless upgrading an old single-user database.

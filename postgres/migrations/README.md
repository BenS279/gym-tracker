# Historical migrations

These SQL files were used to upgrade databases during development. **Fresh installs should use `postgres/init/` instead** (applied automatically by Docker or via `npm run db:setup`).

| File | Purpose |
|------|---------|
| `002_workout.sql` | Added workout tables (now in `init/02-workout.sql`) |
| `003_remove_gym_categories.sql` | Removed deprecated category columns |
| `004_users_auth.sql` | Added users + migrated `default` → `dev` (one-time upgrade) |
| `008_rest_day_meals.sql` | Rest day meal plans table (mirrors `training_day_meals`) |

For a new cloud database, run only `postgres/init/` — do not run `004_users_auth.sql` unless upgrading an old single-user database.

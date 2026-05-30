# PostgreSQL

Schema and setup for the Gym Tracker API.

## Fresh install (recommended)

### Docker (local dev)

```powershell
docker compose up -d postgres
```

All files in `postgres/init/` run automatically on **first** container start:

| File | Contents |
|------|----------|
| `01-schema.sql` | Core tables + ingredient seed data |
| `02-workout.sql` | Workout programs, sessions, exercises |
| `03-auth.sql` | Users table (empty) |

To reset and re-apply from scratch:

```powershell
docker compose down -v
docker compose up -d postgres
```

### Any Postgres host (local or cloud)

Set `DATABASE_URL` and run from `server/`:

```bash
npm run db:setup
```

This is **idempotent** — safe to run on an empty cloud database before first deploy.

### Optional local test users

**Do not run on production.**

```bash
cd server
npm run db:seed-dev
```

Creates `dev` / `dev123` and `ben` / `ben123`.

### Production user

```bash
cd server
npm run db:create-user -- myuser mypassword "My Name"
```

## Connection (Docker local)

```
postgresql://gym:gym@127.0.0.1:5433/gym_tracker
```

Host port **5433** maps to container 5432.

## Cloud checklist

1. Provision empty PostgreSQL (Railway, Supabase, RDS, etc.).
2. Set server `DATABASE_URL` to the provider connection string.
3. Run `npm run db:setup` once.
4. Run `npm run db:create-user` for your first account.
5. Set `JWT_SECRET` on the server.
6. Deploy API and Expo with `EXPO_PUBLIC_API_BASE_URL` pointing at the API.

## Historical migrations

`postgres/migrations/` holds incremental SQL from earlier development (workout add-on, auth migration from single-user `default`, category cleanup). **Fresh installs use `postgres/init/` instead.**

`postgres/schema.sql` is kept as a legacy alias of `01-schema.sql` for reference.

## Legacy MySQL data

One-time MySQL → Postgres copy script (XAMPP era): `OLD/scripts/migrate-mysql-to-postgres.ts`

# Gym Tracker API (TypeScript + PostgreSQL)

Hono API for the Expo app. Endpoints keep legacy `*.php` path names for compatibility.

## Prerequisites

- PostgreSQL: `docker compose up -d postgres` (host port **5433**)
- Verify: `powershell -ExecutionPolicy Bypass -File scripts\verify-postgres.ps1`

## Setup

```powershell
cd server
copy .env.example .env
npm install
npm run db:setup
npm run db:seed-dev
npm run dev
```

Open http://localhost:3000/health

## Admin panel (Phase 1)

1. Apply migrations: `npm run db:migrate` (adds roles, login events, audit log; promotes `dev` to admin).
2. Build the admin UI: `npm run admin:build` (or `cd ../admin-web && npm install && npm run build`).
3. Restart the API (`npm run dev`).
4. Open the admin panel:
   - **Direct (API server):** http://localhost:3000/admin/
   - **Same URL as the Expo web app (dev):** http://localhost:8081/admin/ — Metro proxies `/admin` to the API (API must still be running on port 3000).

   Sign in with your admin account (e.g. `dev` / `dev123` after `db:seed-dev`).

| Path | Purpose |
|------|---------|
| `/admin/` | Admin SPA (dark UI, separate from the member app) |
| `/admin/api/login` | Admin login (admin role only) |
| `/admin/api/users` | User management |
| `/admin/api/ingredients` | Global food catalog |
| `/admin/api/activity` | Dashboard stats + recent logins |

With `API_PATH_PREFIX=/api` (production), use `/api/admin/*` for the API and set `VITE_ADMIN_API_BASE=/api/admin` when building the admin UI.

## Database commands

| Command | Purpose |
|---------|---------|
| `npm run db:setup` | Apply full schema to `DATABASE_URL` (local or cloud) |
| `npm run db:seed-dev` | Add local test users (`dev`/`dev123`, `ben`/`ben123`) |
| `npm run db:create-user -- user pass "Name"` | Create a production user |

## Point Expo at the API

In `expo-app/.env`:

```
EXPO_PUBLIC_API_BASE_URL=http://localhost:3000
```

On a physical phone, use your PC's LAN IP (e.g. `http://192.168.0.22:3000`).

## Endpoints

| Path | Methods | Auth |
|------|---------|------|
| `/health` | GET | public |
| `/auth/login` | POST | public |
| `/auth/me` | GET | JWT |
| `/daily-log.php` | GET, POST | JWT |
| `/check-in-form.php` | GET, POST | JWT |
| `/ingredients.php` | GET, search, import | JWT — read/search/import for meal logging |
| `/ingredients.php` | POST, PUT, DELETE | JWT — **admin role only** |
| `/ingredients.php/search?q=` | GET | JWT — search shared catalog |

After `npm run db:setup`, run **`npm run db:seed-food-register`** once to load ~2,900 UK CoFID foods for instant search.
| `/supplements.php` | GET, POST | JWT |
| `/theme.php` | GET, POST | JWT |
| `/cardio-targets.php` | GET, POST | JWT |
| `/coaching-roadmap.php` | GET, POST | JWT |
| `/training-day-meals.php` | GET, POST | JWT |
| `/rest-day-meals.php` | GET, POST | JWT |
| `/exercises.php` | GET, POST, PUT, DELETE | JWT |
| `/workout-programs.php` | GET, POST, DELETE | JWT |
| `/workout-preferences.php` | GET, POST | JWT |
| `/workout-sessions.php` | GET, POST, PATCH | JWT |

## Cloud deployment

1. Set `DATABASE_URL` and `JWT_SECRET` in the host environment.
2. Run `npm run db:setup` once against the empty database.
3. Run `npm run db:create-user` for your first account.
4. Deploy with `npm start`.

## Daily dev workflow

```powershell
docker compose up -d postgres
cd server && npm run dev
cd expo-app && npx expo start
```

Legacy PHP/HTML code is archived in `../OLD/`.

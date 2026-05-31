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

The admin UI is a **separate static deploy** (`admin-web/`). The API serves JSON only — it does not host the admin SPA in production.

1. Apply migrations: `npm run db:migrate` (adds roles, login events, audit log; promotes `dev` to admin).
2. **Local dev** (pick one):
   - **Vite dev server:** `npm run admin:dev` → http://localhost:5174/admin/ (API must be running: `npm run dev`)
   - **API serves static:** `npm run admin:build`, set `ADMIN_SERVE_STATIC=true` in `.env`, restart API → http://localhost:3000/admin/
3. **Production:** `npm run admin:build:prod`, deploy `admin-web/dist/` to static hosting at `/admin`. See `../admin-web/README.md`.

   Sign in with your admin account (e.g. `dev` / `dev123` after `db:seed-dev`).

| Path | Purpose |
|------|---------|
| `/admin/` | Admin SPA (local with `ADMIN_SERVE_STATIC=true`, or separate static host in prod) |
| `/admin/api/*` | Admin JSON API (local, no `API_PATH_PREFIX`) |
| `/api/admin/*` | Admin JSON API (production with `API_PATH_PREFIX=/api`) |

Expo web dev proxies `/admin` to the Vite dev server when `npm run admin:dev` is running. Set `EXPO_PUBLIC_ADMIN_URL` in production if admin is on a different origin.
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

1. Set `DATABASE_URL`, `JWT_SECRET`, and `API_PATH_PREFIX=/api` in the host environment.
2. Do **not** set `ADMIN_SERVE_STATIC` in production.
3. Run `npm run db:setup` once against the empty database.
4. Run `npm run db:create-user` for your first account.
5. Deploy with `npm start` (Node web service only).
6. Deploy admin separately: `npm run admin:build:prod`, upload `admin-web/dist/` to a static site at `/admin`.

See **Admin panel** above and `../admin-web/README.md`.

## Daily dev workflow

```powershell
docker compose up -d postgres
cd server && npm run dev
cd expo-app && npx expo start
```

Legacy PHP/HTML code is archived in `../OLD/`.

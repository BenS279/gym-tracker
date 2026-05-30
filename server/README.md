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
| `/ingredients.php` | GET, POST, PUT, DELETE | JWT — shared `ingredient_catalog` (all users) |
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

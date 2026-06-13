# YourPT.app

Expo mobile/web app with a Node (Hono) API and PostgreSQL database.

## Quick start (local)

### 1. Database

```powershell
docker compose up -d postgres
```

On first run, Docker applies all SQL files in `postgres/init/` automatically (schema, workouts, auth).

Optional — verify:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\verify-postgres.ps1
```

Optional — add local test users (`dev` / `dev123`, `ben` / `ben123`):

```powershell
cd server
npm install
npm run db:seed-dev
```

### 2. API server

```powershell
cd server
copy .env.example .env
npm install
npm run dev
```

API: `http://localhost:3000` — health check at `/health`

### 3. Expo app

```powershell
cd expo-app
copy .env.example .env
npm install
npx expo start
```

Set `EXPO_PUBLIC_API_BASE_URL` in `expo-app/.env` to your API URL (e.g. `http://192.168.0.22:3000` on a physical device).

## Cloud deployment (fresh database)

No need to carry over local test data. On your hosted PostgreSQL:

1. Create an empty database.
2. Set `DATABASE_URL` in the server environment.
3. Run once:

```bash
cd server
npm install
npm run db:setup
npm run db:create-user -- yourusername yourpassword "Your Name"
```

4. Deploy the server with `JWT_SECRET` set to a strong random value.
5. Point the Expo/web build at your API URL via `EXPO_PUBLIC_API_BASE_URL`.
6. Deploy member static (includes admin): from repo root, `npm run export:web:prod` → upload `expo-app/dist/`.

See **`DEPLOY.md`** for the full yourpt.app production checklist (API + member static with bundled admin). Dev deploy: **`DEPLOY-DEV.md`**. Pilot coaches: **`STAGE-A.md`**.

## Project layout

| Path | Purpose |
|------|---------|
| `expo-app/` | React Native / Expo client |
| `admin-web/` | Admin panel (bundled into member static export at `/admin/`) |
| `server/` | Hono API (TypeScript) |
| `postgres/init/` | Idempotent schema SQL (auto-run by Docker) |
| `postgres/seed-dev.sql` | Optional local test users |
| `scripts/` | Dev setup helpers |
| `OLD/` | Archived PHP/HTML/XAMPP stack |

## Database commands

Run from `server/`:

| Command | Purpose |
|---------|---------|
| `npm run db:setup` | Apply full schema to `DATABASE_URL` (local or cloud) |
| `npm run db:seed-dev` | Add test users for local dev only |
| `npm run db:create-user -- user pass "Name"` | Create a production user |

Reset local Docker database:

```powershell
docker compose down -v
docker compose up -d postgres
cd server
npm run db:seed-dev
```

## Legacy code

The original XAMPP + PHP + MySQL app lives in **`OLD/`** for reference only.

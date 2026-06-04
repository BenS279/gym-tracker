# Gym Tracker — Coach Portal

Web UI for coaches at **`/coach/`** on the same domain as the member app.

## Local development

```powershell
cd coach-web
npm ci
npm run dev
```

Open http://localhost:5175/coach/ — Vite dev server with hot reload.

To run beside the API with static serving:

```powershell
cd coach-web && npm run build
cd ../server
$env:COACH_SERVE_STATIC="true"
npm run dev
```

Open http://localhost:3000/coach/

## Auth & clients API

- Sign in with a **coach** or **admin** account (`/api/auth/login`).
- **Clients** page uses `GET/POST /api/coach/clients` (real roster from `coach_clients`).

```powershell
npm run db:migrate
npm run db:link-coach-client -- coach ben
```

## Production bundle

From repo root:

```powershell
npm run coach:bundle
```

Copies `coach-web/dist` → `expo-app/public/coach/`. Included automatically in `npm run export:web:prod`.

## Must-have sections (UI)

- Dashboard, Clients, Check-ins, Programs, Nutrition, Messaging, Forms, Settings

Backend integration (`/api/coach/*`, `coach_clients`, weekly forms, reviews) is planned for a later phase.

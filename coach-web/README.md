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

## Auth & API

- Sign in with a **coach** or **admin** account (`/api/auth/login`).
- **Clients:** `GET/POST /api/coach/clients`, plan lock `GET/PATCH .../plan-control`
- **Workout programs:** `GET/POST/DELETE /api/coach/clients/:clientId/workout-programs` (member-equivalent shape; `?id=` / `?dayId=` for detail)
- **Exercise search:** `GET /api/coach/clients/:clientId/exercises/search?q=`
- **Nutrition:** `GET/POST .../training-day-meals`, `.../rest-day-meals`, `.../coaching-roadmap`, `.../ingredients` (+ `/search?q=`)

```powershell
cd ../server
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

- Dashboard, Clients (workout & nutrition per client), Check-ins, Messaging, Forms, Settings

- **Dashboard:** `GET /api/coach/dashboard` — live stats, clients needing attention, recent check-in activity
- **Check-ins:** `GET /api/coach/check-ins` — recent submissions across roster; per client `GET /api/coach/clients/:id/daily-log`
- **Cardio targets:** `GET/POST /api/coach/clients/:id/cardio-targets` — steps and weekly cardio targets (syncs to client roadmap)
- **Check-in forms:** `GET/POST /api/coach/forms/daily` and `.../weekly` — shared templates for all clients. Coached members use the shared daily form; they cannot edit it in app settings.
- **Weekly check-ins:** `GET /api/coach/weekly-check-ins` — roster submissions. Per client: `GET /api/coach/clients/:id/weekly-check-ins` and `PATCH .../weekly-check-ins/settings` for that client’s check-in day (0=Sun … 6=Sat). Member APIs: `/weekly-check-in-form.php`, `/weekly-check-in.php`.
- Client profiles include **last active in app** (`users.last_active_at`) on Overview and the clients list.
- **Forms** page: daily editor per client; weekly review (photos) is planned. Messaging is still mock/placeholder UI. Nutrition (meals + roadmap) is editable per client under **Clients → Nutrition**.

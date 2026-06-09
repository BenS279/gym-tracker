# Dev deployment (DigitalOcean App Platform)

Dev app URL example: `https://gym-app-dev-pwpe4.ondigitalocean.app`

**Use `.do/app.dev.yaml` for the dev app — not `.do/app.yaml` (prod).**

---

## Symptom: custom domain gone after pasting App Spec

Replacing the whole spec **without** a `domains:` block removes `dev.sleeps.dev` and leaves only the default `*.ondigitalocean.app` URL.

**Fix (pick one):**

1. **UI (fast):** Apps → **gym-app-dev** → **Settings** → **Domains** → **Add Domain** → `dev.sleeps.dev` → set as **Primary** → confirm DNS (CNAME to the app’s `ondigitalocean.app` hostname, or use **sleeps.dev** zone if DNS is on DigitalOcean).
2. **Spec (persistent):** Paste the updated `.do/app.dev.yaml` (includes `domains:`) → **Save** → redeploy.

After restoring the domain, set static-site build env **`EXPO_PUBLIC_API_BASE_URL`** to `https://dev.sleeps.dev/api` and redeploy the static component so the member app calls the right API.

If `zone: sleeps.dev` fails (domain not on your DO account), remove the `zone` line from the spec and use a **CNAME** for `dev` → your app’s default hostname instead.

---

## Symptom: login shows “A database error occurred” (all portals)

**Cause:** `JWT_SECRET` was cleared when the App Spec was pasted with an empty `JWT_SECRET: type: SECRET` entry. The database is fine (`/api/health` shows `"database": true`). Login fails when signing the token (misreported as a database error).

**Fix:**

1. **Apps → gym-app-dev → gym-tracker-server-dev → Settings → Environment Variables**
2. Add or edit **`JWT_SECRET`** → **Encrypt** → paste a long random string (32+ characters)
3. **Save** → **Restart** the Web Service (or redeploy)
4. Confirm: `GET https://dev.sleeps.dev/api/health` → `"jwt_secret": true` (after you deploy the latest server code)

Do **not** put `JWT_SECRET` in `.do/app.dev.yaml` — that wipes the value when you paste the spec again.

---

## Symptom: `/api` and `/api/health` return 404, but `/` and `/admin/` work

The **static site** is deployed; the **Web Service (API) is not receiving traffic**.

Server logs show `Gym Tracker API listening on .../api` but the public URL returns plain text `404 Not Found` (not JSON) — DigitalOcean is not routing `/api` to the Web Service.

**Fix:** add **`ingress` rules** at the app level (see `.do/app.dev.yaml`). Per-component `routes` alone is often not enough on newer App Platform apps.

### Apply the fix (recommended)

1. Commit/push `.do/app.dev.yaml` on branch **`dev`**
2. DigitalOcean → **Apps → gym-app-dev → Settings → App Spec**
3. Click **Edit** → replace the whole spec with the contents of **`.do/app.dev.yaml`**
4. If you already have a `gym-db-dev` database, remove the `databases:` block from the spec before saving (or DO may try to create a duplicate) — keep `DATABASE_URL` linked in the UI
5. **Save** → wait for redeploy
6. Test: `https://YOUR-DEV-URL.ondigitalocean.app/api/health`

The spec must include:

```yaml
ingress:
  rules:
    - match:
        path:
          prefix: /api
      component:
        name: gym-tracker-server
        preserve_path_prefix: true
    - match:
        path:
          prefix: /
      component:
        name: gym-tracker-expo-app
```

`/api` rule **must be above** `/` in the list.

---

## Symptom (older notes): static only, no Web Service

## Fix (choose one)

### A. Add the missing Web Service (fastest if app already exists)

1. DigitalOcean → **Apps** → your **dev** app → **Components**
2. You must see **two** components:
   - **Web Service** (`server`) — API
   - **Static Site** (`expo-app`) — member + admin UI
3. If only Static Site exists → **Create** → **Web Service**:
   - Source: GitHub `BenS279/gym-tracker`, branch **`dev`**
   - Source directory: `server`
   - Build: `npm ci`
   - Run: `npm start`
   - HTTP port: **3000**
4. **Environment variables** (Web Service):
   - `API_PATH_PREFIX` = `/api`
   - `DATABASE_URL` = link to **gym-db-dev** (not prod)
   - `JWT_SECRET` = (dev secret)
   - `NODE_ENV` = `production`
5. **HTTP request routes** (Web Service):
   - Path: **`/api`**
   - **Preserve path prefix: ON** (required)
6. **Health check**: `/api/health`, port 3000
7. **Deploy** and wait until Web Service status is **Running**
8. Test: `https://YOUR-DEV-URL.ondigitalocean.app/api/health` → JSON with `"ok": true`

### B. Re-apply app spec from repo

1. Merge/commit `.do/app.dev.yaml` on branch **`dev`**
2. Dev app → **Settings** → **App Spec**
3. If synced from GitHub: ensure dev app uses **`dev` branch** and ideally **`.do/app.dev.yaml`** (not prod `app.yaml`)
4. Or **Edit Spec** → paste contents of `.do/app.dev.yaml` → **Save** → deploy
5. If spec tries to create a second database, attach your existing **gym-db-dev** in the UI and remove duplicate DB from spec if needed

### C. Recreate dev app (clean slate)

1. Note dev DB connection string (keep **gym-db-dev** — don’t delete the database)
2. Create new app → GitHub → branch **`dev`**
3. Import spec from `.do/app.dev.yaml`
4. Set `JWT_SECRET`, link existing database if prompted
5. Update `EXPO_PUBLIC_API_BASE_URL` in spec if your default URL changed

---

## Do not sync prod `.do/app.yaml` to the dev app

| File | Branch | Used by |
|------|--------|---------|
| `.do/app.yaml` | `main` | **Production** app only |
| `.do/app.dev.yaml` | `dev` | **Dev** app only |

Merging `main` → `dev` updates `app.yaml` on the dev branch; that is fine **if the dev DO app reads `app.dev.yaml`**, not `app.yaml`.

---

## Checklist after fix

```text
[ ] Two components: Web Service + Static Site
[ ] Web Service logs: "Gym Tracker API listening on .../api"
[ ] GET /api/        → JSON { "name": "Gym Tracker API", ... }
[ ] GET /api/health  → JSON { "ok": true, ... }
[ ] Static EXPO_PUBLIC_API_BASE_URL = https://YOUR-DEV-URL/api (rebuild static after change)
[ ] db:setup + db:migrate run against gym-db-dev
```

---

## Symptom: refresh on `/admin/food` or `/coach/clients` shows “Unmatched Route”

**Cause:** DigitalOcean’s static site `catchall_document` only applies to the **root** `index.html`. Deep paths like `/admin/food` do not find `admin/food/index.html` (until the export script adds them) and fall back to the **member** Expo app, which has no matching route.

**Fix (use both):**

1. **Static export** — `export:web:prod` runs `scripts/spa-fallback-indexes.mjs` so known routes get `dist/admin/<route>/index.html` (and the same under `coach/`).
2. **Ingress + API** — route `/admin` and `/coach` to the **Web Service** (see `.do/app.dev.yaml`). The API serves those SPAs with proper SPA fallback and handles dynamic URLs (e.g. `/admin/users/123`, `/coach/clients/5`).

After updating the App Spec, redeploy **both** the Web Service and the static site.

---

## Symptom: `/admin` and `/coach` return 404 (plain “Not Found”)

**Cause:** Ingress sends `/admin` and `/coach` to the **Web Service**, but App Platform only deploys the `server/` folder. Builds that run `admin-web` / `coach-web` in `../` leave `dist/` **outside** the runtime image, so the API never mounts the SPAs.

**Fix:** Web Service `build_command` must end with `node scripts/copy-portal-static.mjs` (copies into `server/static/admin` and `server/static/coach`). See `.do/app.dev.yaml`.

**Fix in `.do/app.dev.yaml`:** `/admin` and `/coach` must **not** be in ingress (they belong on the static site). Only `/api` and `/` should be listed.

After redeploying the static site, verify `GET /api/health` → `checks.portals.admin.indexExists` is only needed if you route portals to the API again.

---

## Coach client subdomains on dev (`dev.yourpt.app`)

Use this to test coach-branded client portals **without touching production** `yourpt.app`.

### URL layout (dev)

| URL | Purpose |
|-----|---------|
| `https://dev.yourpt.app` | Dev apex — coach dashboard `/coach/`, admin `/admin/`, member app `/` |
| `https://dev.yourpt.app/coach/` | Coach signs in here |
| `https://strivecoaching.dev.yourpt.app` | Example **client** portal (coach picks slug in Client app) |

Production `yourpt.app` stays on your live app until you deliberately cut over.

### 1. DNS (yourpt.app registrar — do not change apex `yourpt.app` yet)

Point only **dev** hosts at the **dev** DigitalOcean app (`gym-app-dev`):

| Record | Type | Target |
|--------|------|--------|
| `dev` | CNAME | `gym-app-dev-….ondigitalocean.app` (from DO app settings) |
| `*` (under `dev`) or `*.dev` | CNAME | same target |

Exact syntax depends on your DNS provider:

- **Cloudflare / many registrars:** `dev` → CNAME → DO hostname; `*.dev` → CNAME → same (wildcard under `dev.yourpt.app`).
- **DigitalOcean DNS** (if `yourpt.app` zone is on DO): add `dev.yourpt.app` and wildcard `*.dev.yourpt.app` in Networking → Domains on **gym-app-dev**.

Leave **`yourpt.app`** and **`www`** pointing at your **production** app unchanged.

### 2. DigitalOcean — gym-app-dev domains

1. Apps → **gym-app-dev** → **Networking** → **Add domain** → `dev.yourpt.app`
2. Complete SSL verification (TXT/CNAME as shown)
3. **Add domain** → `*.dev.yourpt.app` (wildcard for client portals)
4. Complete wildcard SSL TXT records when prompted

You can keep `dev.sleeps.dev` as an extra alias on the same app if you still use it.

### 3. Environment variables (dev only)

Set on **gym-app-dev** (see `.do/app.dev.yaml`):

**Web Service (`gym-tracker-server-dev`):**

```env
COACH_PORTAL_ROOT_DOMAIN=dev.yourpt.app
CORS_ALLOWED_ORIGINS=https://dev.sleeps.dev,https://dev.yourpt.app
```

Coach subdomains (`https://slug.dev.yourpt.app`) are allowed automatically — do not list every slug.

**Static site (`gym-tracker-expo-app`):**

```env
EXPO_PUBLIC_API_BASE_URL=https://dev.yourpt.app/api
EXPO_PUBLIC_PORTAL_ROOT_DOMAIN=dev.yourpt.app
EXPO_PUBLIC_PORTAL_APEX_URL=https://dev.yourpt.app
```

Redeploy the **static** component after changing build-time env vars.

### 4. Database migration

```powershell
$env:DATABASE_URL = "postgresql://...@...gym-db-dev?sslmode=require"
cd server
npm run db:migrate
```

Applies `024_coach_portals.sql` on the **dev** database only.

### 5. Test on dev

1. Open `https://dev.yourpt.app/coach/` → sign in as coach
2. **Client app** → set subdomain e.g. `strivecoaching` → Save
3. Customise **Login screen** tab → Save changes
4. Open `https://strivecoaching.dev.yourpt.app` → branded login
5. `GET https://strivecoaching.dev.yourpt.app/api/public/portal` → JSON with config
6. Client (linked to that coach) can log in; wrong coach / coach account on client URL → 403

### Cutover checklist (dev → production `yourpt.app`)

When dev is stable, enable on **production** app (`main` / gym-app) — **not** by copying the dev database:

| Item | Dev | Production |
|------|-----|------------|
| App | `gym-app-dev` | `gym-app` (live) |
| DB | `gym-db-dev` | `gym-db` |
| `COACH_PORTAL_ROOT_DOMAIN` | `dev.yourpt.app` | `yourpt.app` |
| `EXPO_PUBLIC_PORTAL_ROOT_DOMAIN` | `dev.yourpt.app` | `yourpt.app` |
| `EXPO_PUBLIC_PORTAL_APEX_URL` | `https://dev.yourpt.app` | `https://yourpt.app` |
| DNS | `dev` + `*.dev.yourpt.app` → dev app | `yourpt.app` + `*.yourpt.app` → prod app |
| Coach portal URLs | `slug.dev.yourpt.app` | `slug.yourpt.app` |

**Steps for production:**

1. Run `npm run db:migrate` on **production** `DATABASE_URL` (migration 024).
2. Add `yourpt.app` + `*.yourpt.app` to **production** DO app (if not already).
3. Set production env vars above on prod server + static site; rebuild static site.
4. Coaches **re-save** their subdomain in `/coach/app` on production (portal rows live in prod DB — not copied from dev).
5. Share new client links: `https://strivecoaching.yourpt.app` (no `.dev`).

**What stays safe during dev work:**

- Production `yourpt.app` DNS and env unchanged
- Dev and prod use separate databases — dev coach portals never affect live clients
- Same codebase on `dev` vs `main` branch; only env + DNS differ

---

## Coach portal on dev (`/coach/`)

The coach UI is a static SPA bundled into the **same** static site as the member app and admin (no separate component).

### 1. Push code to the `dev` branch

Commit and push the `coach-web/` folder and related scripts on branch **`dev`** (the dev app deploys from `dev`, not `main`).

### 2. Static site build must include `coach-web`

In **Apps → gym-app-dev → gym-tracker-expo-app → Settings**, the build command should match `.do/app.dev.yaml`:

```text
npm ci && cd ../admin-web && npm ci && cd ../coach-web && npm ci && cd ../expo-app && npm run export:web:prod
```

If you edit the App Spec in the DO UI, paste the updated `.do/app.dev.yaml` and **Save** so the static site rebuilds.

### 3. Wait for deploy

**Activity** tab → latest deploy on **gym-tracker-expo-app** must succeed. Build logs should show `Building coach-web...` and `Coach bundle OK`.

### 4. Open the coach portal

```text
https://gym-app-dev-pwpe4.ondigitalocean.app/coach/
```

(Replace with your dev app’s default URL if different.)

Use a **trailing slash** or let the page redirect: `/coach` → `/coach/`.

### 5. Sign in

Sign in at `/coach/login` with a **coach** or **admin** account (same JWT as the member app). The portal calls `/api/auth/login` and `/api/coach/...`.

**Workout programs (Phase B):** open a client → **Programs** tab, or **Programs** in the sidebar. Coach APIs:

- `GET/POST/DELETE /api/coach/clients/:clientId/workout-programs` (same query/body shape as member `/api/workout-programs`)
- `GET /api/coach/clients/:clientId/exercises/search?q=...` for the program editor

Coaches can edit client programs even when **coach-managed plans** is on (members stay view-only).

**Nutrition & roadmap (Phase C):** open a client → **Nutrition** tab. Coach APIs:

- `GET/POST /api/coach/clients/:clientId/training-day-meals` and `.../rest-day-meals` (same body as member meal endpoints)
- `GET/POST /api/coach/clients/:clientId/coaching-roadmap`
- `GET /api/coach/clients/:clientId/ingredients` and `.../ingredients/search?q=...`
- `POST /api/coach/clients/:clientId/ingredients/submit` — manual food entry (same as member `/ingredients.php/submit`, attributed to the client)

Coached members cannot edit nutrition or roadmap in the app when they have a linked coach (coach portal only).

### Quick checks if `/coach/` fails

| Symptom | Likely cause |
|---------|----------------|
| 404 on `/coach/` | Static deploy is old — push `dev` and redeploy static component |
| Member app instead of coach UI | `dist/coach/index.html` missing — build failed or old `export:web:prod` |
| Blank page | Open browser devtools → 404 on `/coach/assets/*.js` — rebuild static site |
| `/api` 404 | API ingress issue — see top of this doc; coach UI still works without API for preview |

### Verify build output locally (optional)

From repo root:

```powershell
cd coach-web; npm install; cd ..
cd admin-web; npm ci; cd ..
cd expo-app; npm ci
$env:EXPO_PUBLIC_API_BASE_URL="https://gym-app-dev-pwpe4.ondigitalocean.app/api"
npm run export:web:prod
```

Then confirm `expo-app/dist/coach/index.html` contains `Gym Tracker Coach`.

---

## Common mistakes

| Mistake | Result |
|---------|--------|
| Only Static Site component | `/api` → 404 |
| `API_PATH_PREFIX` not set | `/api/health` → 404 with preserve prefix ON |
| Preserve path prefix **OFF** | `/api/health` → 404 |
| Web Service is a **Worker** not Web Service | No HTTP routes |
| Web Service deploy **failed** (check Logs) | No API routing |
| Prod `DATABASE_URL` on dev API | Crash loop / unhealthy service |
| **Missing `ingress` rules** in App Spec | API runs in logs but `/api` → 404 |

### Plan B — if ingress still fails

On the Web Service, try **stripped paths** (no preserve prefix):

1. Remove env var `API_PATH_PREFIX` (or set empty)
2. Ingress rule for API: `preserve_path_prefix: false` (or omit)
3. Health check path: **`/health`** (not `/api/health`)
4. Redeploy

External `/api/health` is stripped to `/health` inside the container, which matches the server when `API_PATH_PREFIX` is unset.

---

## Login: "A database error occurred"

Check health first: `https://YOUR-DEV-URL.ondigitalocean.app/api/health`

### `"database": false` — connection problem

**Fix `DATABASE_URL` on the Web Service** (most common on dev):

```yaml
- key: DATABASE_URL
  scope: RUN_TIME
  value: ${gym-db-dev.DATABASE_URL}
```

Do **not** use PowerShell syntax like `$env:DATABASE_URL = "postgresql://..."`.

Redeploy the API after changing env vars.

If health mentions **certificate / SSL**, push the latest `server` code (pool SSL fix) and redeploy.

### `"database": true` but tables missing — run setup once

From your PC (add your IP to **Database → Trusted sources**):

```powershell
$env:DATABASE_URL = "postgresql://...@host:25060/gym-db-dev?sslmode=require"
cd server
npm.cmd run db:setup
npm.cmd run db:migrate
npm.cmd run db:seed-dev
```

`db:seed-dev` adds **dev/dev123** and **ben/ben123** (dev only).

Or: `npm.cmd run db:create-user -- myuser mypassword "My Name"`

### Coach-managed plans (no `psql` required)

From `server/` (set `$env:DATABASE_URL` to your dev DB when not local):

```powershell
npm.cmd run db:migrate
npm.cmd run db:create-user -- coach coach123 "Demo Coach"
npm.cmd run db:promote-coach -- coach
npm.cmd run db:link-coach-client -- coach ben
```

- Member app: sign in as **ben** / **ben123** → plan editing locked  
- Coach portal: **coach** / **coach123** at `/coach/` → client **ben** → **Programs** to edit workouts, or **App settings** to toggle plan lock

### `"database": true`, tables OK — wrong credentials

Create a user or use seed accounts above. Prod users do not exist on the dev database.

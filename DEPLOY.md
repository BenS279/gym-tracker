# Deploying yourpt.app (production)



Two **DigitalOcean App Platform** components on one domain (admin and coach SPAs are bundled into the member static export):



| Component | Source | URL |

|-----------|--------|-----|

| **API** (Web Service) | `server/` | `https://yourpt.app/api/*` |

| **Member app** (Static Site) | `expo-app/` export (includes `public/admin/`, `public/coach/`) | `https://yourpt.app/`, `/admin/`, `/coach/` |



The API serves **JSON only** in production. It does **not** host the admin SPA unless `ADMIN_SERVE_STATIC=true` (local dev only).



Reference spec: `.do/app.yaml` (branch **`main`** → production app **`gym-app`**)

> **Dev site is separate:** branch **`dev`** deploys via `.do/app.dev.yaml` to **`gym-app-dev`** at `dev.sleeps.dev`. Production URL changes here do not affect dev.



---



## Pre-deploy build commands

> **Email (required before public launch):** Phase 2 adds password reset and signup emails. On the **live API**, set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and `EMAIL_FROM` on a **verified domain** in Resend. Also set `APP_PUBLIC_URL` (e.g. `https://yourpt.app`) so reset links point to your site. Local dev uses `EMAIL_PROVIDER=console` (logs only). Test with `cd server && npm run email:test -- you@example.com` after configuring Resend.

> **Stripe (when you turn on coach billing):** Set `COACH_BILLING_ENABLED=true`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_ID` on the API. Register webhook endpoint `https://yourpt.app/api/webhooks/stripe` for `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, and `invoice.payment_failed`. Until then, coaches stay on **complimentary** (free) access.

> **Coach billing emails:** Trial reminders, payment-failure notices, and admin-triggered billing reminders are sent via **Resend** (`EMAIL_PROVIDER=resend`, verified `EMAIL_FROM` domain). Stripe still sends its own branded receipts and payment-method emails to customers; our app emails link coaches to **Settings → Billing** in the coach portal. Apply migration `034_billing_email_tracking.sql` (`npm run db:migrate`) so duplicate automated reminders are not sent.

> **Phase 6 (migration `030`):** Run `cd server && npm run db:migrate` for profile photos, in-app messaging, and notification feed tables.

Run from **repo root** before each release (or rely on DO build commands in `app.yaml`):



```powershell

# 1. API — typecheck (build is npm ci + npm start on DO)

cd server

npm ci

npm run typecheck



# 2. Member static site + bundled admin (one command)

cd ..

cd admin-web && npm ci && cd ..

cd expo-app && npm ci && cd ..

npm run export:web:prod

# Deploy: expo-app/dist/  (includes dist/admin/)

```



Equivalent step-by-step:



```powershell

npm run admin:bundle          # admin-web build:prod → expo-app/public/admin/

cd expo-app

$env:EXPO_PUBLIC_API_BASE_URL="https://yourpt.app/api"

npm run export:web

```



Also verify `dist/admin/` when present (post-export copy):

```powershell
node scripts/verify-deploy-ready.mjs --strict
```



---



## 1. API (Web Service)



**Environment:**



```env

API_PATH_PREFIX=/api

DATABASE_URL=...

JWT_SECRET=...

# Transactional email — required in production for signup/forgot-password
# EMAIL_PROVIDER=resend
# RESEND_API_KEY=re_xxxxxxxx
# EMAIL_FROM=YourPT.app <noreply@yourpt.app>
# APP_PUBLIC_URL=https://yourpt.app

NODE_ENV=production

```



Do **not** set `ADMIN_SERVE_STATIC` in production.



**After deploy** (when schema changed):



```powershell

cd server

$env:DATABASE_URL="postgresql://..."   # production connection string

npm run db:migrate

```



### Migrations for existing production DBs



Fresh databases use `postgres/init/` via `npm run db:setup`. Upgrading an older deployment applies idempotent files in `postgres/migrations/`:



| File | Purpose |

|------|---------|

| `009_admin.sql` | Roles, user status, `login_events`, `admin_audit_log` |

| `010_user_password_coach_role.sql` | `must_reset_password`, `coach` role |



Apply all pending migrations: `npm run db:migrate` (see `postgres/migrations/README.md`).



Admin JSON API: **`https://yourpt.app/api/admin/*`**



Health: **`https://yourpt.app/api/health`**



---



## 2. Member static site (includes admin at `/admin/`)



Build from repo root:



```powershell

cd admin-web && npm ci && cd ..

cd expo-app && npm ci && cd ..

npm run export:web:prod

```



This runs `admin-web` production build (`VITE_ADMIN_API_BASE=/api/admin`, Vite base `/admin/`), copies to `expo-app/public/admin/`, then `expo export`. Admin is copied again to `dist/admin/` after export as a safety net so `dist/admin/index.html` is always the admin SPA (Expo no longer defines an `app/admin` route).



Deploy **`expo-app/dist/`** to the member static site component (`routes: /`). Admin assets live at **`dist/admin/`**.



`expo-app/public/_redirects` includes `/admin/* → /admin/index.html` for Netlify-style hosts. **DigitalOcean** only supports a single root catchall, so production also uses `scripts/spa-fallback-indexes.mjs` at export time and routes `/admin` + `/coach` to the API (see `.do/app.yaml` server routes).



Verify after deploy:



- `https://yourpt.app/admin/` → admin login page

- `https://yourpt.app/admin/assets/*.js` → 200

- `https://yourpt.app/api/admin/login` → JSON (POST)



---



## Expo environment variables

`expo-app/.env.example`:

```env
EXPO_PUBLIC_API_BASE_URL=https://yourpt.app/api
# Local dev only — Vite admin on LAN:
# EXPO_PUBLIC_ADMIN_URL=http://192.168.0.22:5174/admin/
```

**DigitalOcean static-site build:** set only `EXPO_PUBLIC_API_BASE_URL`. Do **not** set `EXPO_PUBLIC_ADMIN_URL` — production web uses same-origin `/admin/` automatically. Setting it to `https://yourpt.app/admin/` caused redirect loops when the member app was served at `/admin/` (deploy without bundled admin).

On web, `adminPanelUrl()` defaults to same-origin `/admin/` when `EXPO_PUBLIC_ADMIN_URL` is unset.



---



## Local development



| URL | What |

|-----|------|

| `http://localhost:3000/health` | API |

| `http://localhost:5174/admin/` | Admin via Vite (`cd server && npm run admin:dev`) |

| `http://localhost:3000/admin/` | Admin via API static (`ADMIN_SERVE_STATIC=true` + `npm run admin:build`) |

| `http://localhost:8081/admin-dev/` | Expo dev route — redirects to admin URL from `adminPanelUrl()` |



**Expo `.env` (LAN example):**



```env

EXPO_PUBLIC_API_BASE_URL=http://192.168.0.22:3000

# Vite admin (default redirect target on :8081). Use your LAN IP when testing from other devices:

EXPO_PUBLIC_ADMIN_URL=http://192.168.0.22:5174/admin/

# Or API-served static: EXPO_PUBLIC_ADMIN_URL=http://192.168.0.22:3000/admin/

```



Run `cd server && npm run dev`, then either `npm run admin:dev` (Vite) or `ADMIN_SERVE_STATIC=true` with `npm run admin:build`. Restart Expo after env changes.



Local dev is unchanged — Vite on `:5174` and Expo redirect still work. Production uses static files only (no port 5174).



---



## DigitalOcean: migrate from three components



If production still has a **separate** admin static site component (`gym-tracker-admin`):



1. Deploy this branch so the member static build bundles admin.

2. Confirm `https://yourpt.app/admin/` works from the member static component.

3. Remove the third static site component from the DO app spec (see `.do/app.yaml`).



---



## Post-deploy verification



```powershell

node scripts/verify-deploy-ready.mjs --strict

```



Manual checks:



1. `GET https://yourpt.app/api/health` → `{ ok: true, checks: { schema: { users_role: true, ... } } }`

   If `checks.migrate` is present, run `npm run db:migrate` against production `DATABASE_URL`.

2. Member app loads and can log in

3. `https://yourpt.app/admin/` → page title **YourPT.app Admin** (not Expo member app; view source must **not** contain `__EXPO_ROUTER_HYDRATE__`)

4. `https://yourpt.app/admin/index.html` must differ from `/` (admin SPA ~500 bytes, not ~17 KB Expo HTML)

5. Admin login succeeds against `/api/admin/login`


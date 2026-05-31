# Admin panel (React + Vite)

Separate static deploy for the gym tracker admin UI. The API serves JSON at `/api/admin/*` only — it does **not** host the admin SPA in production.

## Production (bundled in member static export)

Admin is **not** a separate DigitalOcean static component. It is built and copied into the Expo export:

1. From repo root:

   ```powershell
   npm run admin:bundle
   cd expo-app
   $env:EXPO_PUBLIC_API_BASE_URL="https://gym.sleeps.dev/api"
   npm run export:web
   ```

   Or one step: `npm run export:web:prod` from repo root.

   `admin:bundle` runs `build:prod` (`VITE_ADMIN_API_BASE=/api/admin`, Vite base `/admin/`) and copies `dist/` → `expo-app/public/admin/`.

2. Deploy **`expo-app/dist/`** (includes `dist/admin/`).

3. Client routes under `/admin/*` need SPA fallback — see `expo-app/public/_redirects`.

### Verify after deploy

- `https://your-domain/admin/` → admin login page
- `https://your-domain/api/admin/login` → JSON (POST)

## Local development

**Option A — Vite dev server (recommended)**

```powershell
cd server
npm run dev          # API on :3000
npm run admin:dev    # Admin UI on http://localhost:5174/admin/ (also on LAN :5174)
```

Expo web (`:8081/admin/`) embeds the admin SPA in an iframe.

- **Same machine:** `EXPO_PUBLIC_ADMIN_URL=http://localhost:5174/admin/` (or omit it — Expo auto-uses `127.0.0.1:5174`).
- **Phone or another PC on your LAN:** you must do both:
  1. Run `npm run admin:dev` (Vite listens on `0.0.0.0:5174`).
  2. Set `EXPO_PUBLIC_ADMIN_URL` in `expo-app/.env` to your dev machine's LAN IP, e.g. `http://192.168.0.22:5174/admin/` — **not** `127.0.0.1`, or the iframe will refuse to connect from the browser on that device.

Restart Expo after changing `.env`.

**Option B — API serves built admin static**

```powershell
cd admin-web && npm install && npm run build
cd ../server
# In .env: ADMIN_SERVE_STATIC=true
npm run dev
```

Open http://localhost:3000/admin/

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Vite dev server with proxy to API `/admin/api` |
| `npm run build` | Dev/local build (API base defaults to `/admin/api` in dev) |
| `npm run build:prod` | Production build with `VITE_ADMIN_API_BASE=/api/admin` |
| `npm run preview` | Preview production build locally |

## API base URL

Configured in `src/api.ts`:

- **Production build:** `/api/admin` (or override with `VITE_ADMIN_API_BASE`)
- **Dev server:** `/admin/api` (proxied to the Node API)

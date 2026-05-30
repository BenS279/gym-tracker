# Legacy XAMPP stack (archived)

This folder contains the **old PHP + MySQL + HTML** version of Gym Tracker. It is **no longer used** by the Expo app or Node API.

## Contents

| Path | Description |
|------|-------------|
| `*.html` | Legacy PWA pages (home, check-in, settings, etc.) |
| `styles.css` | Shared styles for HTML pages |
| `js/` | Client-side JavaScript for the HTML app |
| `api/` | PHP REST API (MySQL) |
| `icons/` | PWA icons for the HTML app |
| `manifest.webmanifest` | PWA manifest |
| `.htaccess` | Apache config for XAMPP |
| `README.md` | Original XAMPP / Namecheap deployment guide |
| `scripts/migrate-mysql-to-postgres.ts` | One-time MySQL → Postgres data copy (historical) |

## Active stack

Use the repo root instead:

- **`expo-app/`** — mobile/web client
- **`server/`** — Node (Hono) API
- **`postgres/`** — PostgreSQL schema and setup
- **`docker-compose.yml`** — local Postgres

To serve the old HTML site (optional), configure Apache to point at this `OLD/` folder.

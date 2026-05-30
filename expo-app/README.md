# Gym Tracker — Expo App

React Native (Expo Router) client for the Gym Tracker API in `../server/`.

## Requirements

- Node.js 18+
- PostgreSQL via Docker (`docker compose up -d postgres` from repo root)
- API running (`cd server && npm run dev`)

## Setup

```bash
cd expo-app
cp .env.example .env
npm install
npx expo start
```

Scan the QR code with Expo Go or press `w` for web.

## Environment

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_API_BASE_URL` | API base URL (default `http://localhost:3000`) |

### Physical device

`localhost` on a phone is the phone itself. Use your PC's LAN IP:

```
EXPO_PUBLIC_API_BASE_URL=http://192.168.0.22:3000
```

Restart Expo after changing env vars.

## Backend

- API: `../server/` — Hono + PostgreSQL on port **3000**
- Database setup: `cd server && npm run db:setup`
- Local test users: `cd server && npm run db:seed-dev`

Legacy PHP/HTML code is archived in `../OLD/`.

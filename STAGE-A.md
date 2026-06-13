# Stage A — Pilot launch (complimentary coaches)

Soft launch with **1–3 real coaches** on **free (complimentary)** access. Stripe stays off until Stage B.

**Live site:** `https://yourpt.app`  
**Admin:** `https://yourpt.app/admin/`  
**Coach portal:** `https://yourpt.app/coach/`

---

## Before your first pilot coach

### Production checklist

- [ ] Email working (Resend + `APP_PUBLIC_URL=https://yourpt.app`)
- [ ] Migrations through **030** on prod DB: `cd server && npm run db:migrate`
- [ ] `COACH_BILLING_ENABLED` **not** set (or `false`) — coaches stay complimentary
- [ ] `COACH_SIGNUP_ENABLED=false` on production API — pilots are **admin-created only**
- [ ] Wildcard DNS `*.yourpt.app` → App Platform (for coach client portals)
- [ ] You have an admin account and can sign in at `/admin/`

Set on **gym-app → gym-tracker-server** (API):

```env
COACH_SIGNUP_ENABLED=false
COACH_PORTAL_ROOT_DOMAIN=yourpt.app
APP_PUBLIC_URL=https://yourpt.app
```

---

## Onboard a pilot coach (recommended flow)

### 1. Create the account (admin)

1. Open **`https://yourpt.app/admin/users`**
2. **Create user** — username, display name, **email** (for password reset), password
3. Open the new user → **Save account type** → **coach**
4. **Coach subscription** → status **`complimentary`** → **Save subscription**
5. Note the **coach code** shown on the user detail page (or coach sees it after first login in Settings)

### 2. Share credentials securely

Send the coach (private channel, not email if password is in plain text):

- Coach login: **`https://yourpt.app/coach/login`**
- Username + temporary password
- Ask them to use **Forgot password** if you prefer not to send a password

### 3. Coach setup (coach does this)

| Step | URL | Action |
|------|-----|--------|
| Profile | `/coach/settings` | Confirm email; copy **coach code** |
| Client app | `/coach/app` | Branding, modules, theme |
| Portal URL | `/coach/app` → Client portal | Pick subdomain e.g. `strivecoaching` → **Save** |
| Clients | `/coach/clients` | **Invite new client** (email) or share coach code |

**Client portal:** `https://{slug}.yourpt.app`  
**Verify:** `GET https://{slug}.yourpt.app/api/public/portal` → JSON

### 4. Onboard pilot clients

**Option A — Self signup (recommended)**

- Client opens `https://yourpt.app/signup` or `https://{slug}.yourpt.app/signup`
- Enters coach code during signup

**Option B — Coach invites client**

- Coach → **Clients** → **Invite new client** — username, display name, and email
- Client gets an email with a link to set their password on the coach portal (e.g. `https://strivecoaching.yourpt.app/recover-password?...`)
- Set the portal subdomain under **Client app** first for a branded link; otherwise the link uses `yourpt.app`

**Option C — Admin CLI**

```powershell
cd server
$env:DATABASE_URL="postgresql://..."   # prod
npm run db:link-coach-client -- coachusername clientusername
```

---

## Handoff template (copy for each pilot)

```text
Welcome to YourPT.app pilot

Coach dashboard: https://yourpt.app/coach/login
Username: ________
Temporary password: ________ (change via Forgot password)

Your coach code (for clients): ________
Client portal (after you set slug in Client app): https://YOUR-SLUG.yourpt.app

Support: support@yourpt.app
```

---

## End-to-end verification

- [ ] Coach can sign in and open `/coach/`
- [ ] Coach code visible in admin user detail and coach Settings
- [ ] Client signs up with coach code → appears in coach client list
- [ ] Client can log in on main site and branded portal
- [ ] Wrong coach cannot log in on `{slug}.yourpt.app`
- [ ] Forgot password email arrives with `https://yourpt.app/...` link
- [ ] Coach can message client; notification feed updates (Phase 6)
- [ ] `/coach/signup` shows closed message (public signup disabled)

**Admin smoke test:** User detail → **Open coach dashboard** (impersonation)

---

## Billing during Stage A

| Setting | Value |
|---------|--------|
| `COACH_BILLING_ENABLED` | unset or `false` |
| Coach subscription status | **`complimentary`** |
| Trial enforcement checkbox | **off** |

Coaches with `complimentary`, `trialing`, or `active` can use the portal.  
`suspended` / `cancelled` / `past_due` block coach and linked clients.

---

## CLI reference (ops)

```powershell
cd server
npm run db:create-user -- jane Pass123! "Jane Coach" jane@example.com
npm run db:promote-coach -- jane
# Set complimentary via admin UI (no CLI for subscription)
npm run db:link-coach-client -- jane clientuser
```

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Coach blocked at login | Admin → user → subscription → **complimentary** |
| No coach code on admin page | Coach logs in once, or admin re-opens user detail |
| Client portal 404 | Wildcard DNS `*.yourpt.app`; coach saved slug in Client app |
| Forgot password no email | User needs **email** on account; check Resend logs |
| Random coach signups | Set `COACH_SIGNUP_ENABLED=false` on prod API |

---

## After Stage A

When pilots are stable:

1. **Stage B** — Stripe (`DEPLOY.md` billing section)
2. **Stage C** — App Store / Play (EAS builds)
3. **Stage D** — Welcome email, email verification, push notifications

See **`DEPLOY.md`** for production deploys and **`DEPLOY-DEV.md`** for dev (`dev.sleeps.dev`).

import { Hono } from "hono";
import { dbErrorMessage, routeErrorMessage } from "../config.js";
import { query } from "../db.js";
import { createAuthToken } from "../lib/jwt.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import {
  normalizeUsername,
  slugUserId,
  validatePassword,
  type UserRole,
} from "../lib/user-account.js";
import {
  fetchUserAuthState,
  fetchUserCredentialsByUsername,
  userAuthStateAllowsLogin,
} from "../lib/user-auth-state.js";
import {
  usersHasLastLoginAt,
  usersHasMustResetPassword,
} from "../lib/db-schema.js";
import { authMiddleware, getAuthUserId, getAuthRole } from "../middleware/auth.js";
import { recordLoginEvent } from "../services/login-events.js";
import { fetchMemberCoachingStatus } from "../services/coaching-access.js";
import { touchUserActive } from "../services/user-activity.js";

function publicAuthUser(user: {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  must_reset_password: boolean;
}) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.display_name,
    role: user.role,
    mustResetPassword: user.must_reset_password,
  };
}

async function publicAuthUserWithCoaching(user: {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  must_reset_password: boolean;
}) {
  const coaching = await fetchMemberCoachingStatus(user.id);
  return {
    ...publicAuthUser(user),
    coaching: {
      isCoached: coaching.isCoached,
      coachManagesPlans: coaching.coachManagesPlans,
      coachDisplayName: coaching.coachDisplayName,
    },
  };
}

export const authRoutes = new Hono();

authRoutes.post("/login", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const username = String(body.username ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "").trim();

    if (!username || !password) {
      jsonError(400, "Username and password are required.");
    }

    const user = await fetchUserCredentialsByUsername(username);
    const passwordOk = user && verifyPassword(password, user.password_hash);

    await recordLoginEvent(c, {
      userId: user?.id ?? null,
      username,
      success: Boolean(passwordOk),
    });

    if (!passwordOk || !user) {
      return c.json({ error: "Invalid username or password." }, 401);
    }

    const state = await fetchUserAuthState(user.id);
    if (!state || !userAuthStateAllowsLogin(state)) {
      const message =
        state?.status === "blocked"
          ? "This account is temporarily blocked."
          : "This account is not available.";
      return c.json({ error: message }, 403);
    }

    if (await usersHasLastLoginAt()) {
      await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
    }
    await touchUserActive(user.id);

    const token = await createAuthToken({
      id: user.id,
      username: user.username,
      displayName: user.display_name,
    });

    return c.json({
      token,
      user: await publicAuthUserWithCoaching(user),
      mustResetPassword: user.must_reset_password,
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.post("/change-password", authMiddleware, async (c) => {
  try {
    const userId = getAuthUserId(c);
    const body = await parseJsonBody(c);
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    try {
      validatePassword(newPassword);
    } catch (e) {
      return c.json({ error: e instanceof Error ? e.message : "Invalid password." }, 400);
    }

    const resetCol = (await usersHasMustResetPassword())
      ? "must_reset_password"
      : "FALSE AS must_reset_password";
    const res = await query<{ password_hash: string; must_reset_password: boolean }>(
      `SELECT password_hash, ${resetCol} FROM users WHERE id = $1 LIMIT 1`,
      [userId]
    );
    const row = res.rows[0];
    if (!row) {
      return c.json({ error: "User not found." }, 404);
    }

    if (!row.must_reset_password) {
      if (!currentPassword || !verifyPassword(currentPassword, row.password_hash)) {
        return c.json({ error: "Current password is incorrect." }, 401);
      }
    }

    const passwordHash = hashPassword(newPassword);
    if (await usersHasMustResetPassword()) {
      await query(
        `UPDATE users SET password_hash = $2, must_reset_password = FALSE, updated_at = NOW() WHERE id = $1`,
        [userId, passwordHash]
      );
    } else {
      await query(
        `UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1`,
        [userId, passwordHash]
      );
    }

    return c.json({ ok: true });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

/** @deprecated Use admin panel POST /admin/login */
authRoutes.post("/users", authMiddleware, async (c) => {
  if (getAuthRole(c) !== "admin") {
    return c.json({ error: "Admin access required." }, 403);
  }

  try {
    const body = await parseJsonBody(c);
    const username = normalizeUsername(String(body.username ?? ""));
    const password = String(body.password ?? "");
    const displayName = String(body.displayName ?? username).trim() || username;

    if (!username || !/^[a-z0-9_-]{2,64}$/.test(username)) {
      jsonError(
        400,
        "Username must be 2–64 characters (letters, numbers, underscore, hyphen)."
      );
    }
    try {
      validatePassword(password);
    } catch (e) {
      jsonError(400, e instanceof Error ? e.message : "Invalid password.");
    }

    const id = slugUserId(username);
    const passwordHash = hashPassword(password);

    const existing = await query<{ id: string }>(
      `SELECT id FROM users WHERE username = $1 OR id = $2 LIMIT 1`,
      [username, id]
    );
    if (existing.rows[0]) {
      return c.json({ error: "That username is already taken." }, 409);
    }

    await query(
      `INSERT INTO users (id, username, display_name, password_hash, role, status)
       VALUES ($1, $2, $3, $4, 'user', 'active')`,
      [id, username, displayName, passwordHash]
    );

    return c.json(
      {
        user: { id, username, displayName, role: "user", mustResetPassword: false },
      },
      201
    );
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

/** Lightweight keep-alive while the app is open (auth middleware also records activity). */
authRoutes.post("/ping", authMiddleware, async (c) => {
  await touchUserActive(getAuthUserId(c));
  return c.json({ ok: true });
});

authRoutes.get("/me", authMiddleware, async (c) => {
  const userId = getAuthUserId(c);
  try {
    const resetCol = (await usersHasMustResetPassword())
      ? "must_reset_password"
      : "FALSE AS must_reset_password";
    const res = await query<{
      id: string;
      username: string;
      display_name: string;
      role: UserRole;
      must_reset_password: boolean;
    }>(
      `SELECT id, username, display_name, role, ${resetCol} FROM users WHERE id = $1 LIMIT 1`,
      [userId]
    );
    const user = res.rows[0];
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }
    return c.json({
      user: await publicAuthUserWithCoaching(user),
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

authRoutes.all("*", (c) => c.json({ error: "Method not allowed." }, 405));

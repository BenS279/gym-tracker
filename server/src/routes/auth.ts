import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { query } from "../db.js";
import { createAuthToken } from "../lib/jwt.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { jsonError, parseJsonBody } from "../lib/http.js";
import {
  DEV_ADMIN_USERNAME,
  normalizeUsername,
  slugUserId,
} from "../lib/user-account.js";
import { authMiddleware, getAuthUserId } from "../middleware/auth.js";

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
}

export const authRoutes = new Hono();

authRoutes.post("/login", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const username = String(body.username ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "");

    if (!username || !password) {
      jsonError(400, "Username and password are required.");
    }

    const res = await query<UserRow>(
      `SELECT id, username, display_name, password_hash
       FROM users WHERE username = $1 LIMIT 1`,
      [username]
    );
    const user = res.rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return c.json({ error: "Invalid username or password." }, 401);
    }

    const token = await createAuthToken({
      id: user.id,
      username: user.username,
      displayName: user.display_name,
    });

    return c.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

authRoutes.post("/users", authMiddleware, async (c) => {
  const callerUsername = c.get("username");
  if (callerUsername !== DEV_ADMIN_USERNAME) {
    return c.json({ error: "Only the dev account can create users." }, 403);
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
    if (password.length < 6) {
      jsonError(400, "Password must be at least 6 characters.");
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
      `INSERT INTO users (id, username, display_name, password_hash)
       VALUES ($1, $2, $3, $4)`,
      [id, username, displayName, passwordHash]
    );

    return c.json(
      {
        user: { id, username, displayName },
      },
      201
    );
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

authRoutes.get("/me", authMiddleware, async (c) => {
  const userId = getAuthUserId(c);
  try {
    const res = await query<{ id: string; username: string; display_name: string }>(
      `SELECT id, username, display_name FROM users WHERE id = $1 LIMIT 1`,
      [userId]
    );
    const user = res.rows[0];
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }
    return c.json({
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
      },
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

authRoutes.all("*", (c) => c.json({ error: "Method not allowed." }, 405));

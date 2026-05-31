import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { query } from "../../db.js";
import { fetchUserAuthState, userAuthStateAllowsLogin } from "../../lib/user-auth-state.js";
import { createAuthToken } from "../../lib/jwt.js";
import { jsonError, parseJsonBody } from "../../lib/http.js";
import { verifyPassword } from "../../lib/password.js";
import type { UserRole, UserStatus } from "../../lib/user-account.js";
import { adminAuthMiddleware, getAdminId } from "../../middleware/admin-auth.js";
import { recordLoginEvent } from "../../services/login-events.js";
import { adminActivityRoutes } from "./activity.js";
import { adminIngredientsRoutes } from "./ingredients.js";
import { adminUsersRoutes } from "./users.js";

const REQUIRED_TABLES = [
  "users",
  "ingredient_catalog",
  "food_register",
  "daily_log",
  "login_events",
  "admin_audit_log",
] as const;

export const adminRoutes = new Hono();

adminRoutes.post("/login", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const username = String(body.username ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "");

    if (!username || !password) {
      jsonError(400, "Username and password are required.");
    }

    const res = await query<{
      id: string;
      username: string;
      display_name: string;
      password_hash: string;
      role: UserRole;
      status: UserStatus;
      deleted_at: Date | null;
    }>(
      `SELECT id, username, display_name, password_hash, role, status, deleted_at
       FROM users WHERE username = $1 LIMIT 1`,
      [username]
    );
    const user = res.rows[0];
    const passwordOk = user && verifyPassword(password, user.password_hash);
    const adminOk = Boolean(passwordOk && user?.role === "admin");

    await recordLoginEvent(c, {
      userId: user?.id ?? null,
      username,
      success: adminOk,
    });

    if (!passwordOk || !user) {
      return c.json({ error: "Invalid username or password." }, 401);
    }
    if (user.role !== "admin") {
      return c.json({ error: "Admin access required." }, 403);
    }
    const state = {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
      role: user.role,
      status: user.status,
      deletedAt: user.deleted_at?.toISOString() ?? null,
    };
    if (!userAuthStateAllowsLogin(state)) {
      return c.json({ error: "This account is not available." }, 403);
    }

    await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);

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
        role: user.role,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminRoutes.get("/me", adminAuthMiddleware, async (c) => {
  const adminId = getAdminId(c);
  const state = await fetchUserAuthState(adminId);
  if (!state || state.role !== "admin") {
    return c.json({ error: "Admin access required." }, 403);
  }
  return c.json({
    user: {
      id: state.id,
      username: state.username,
      displayName: state.displayName,
      role: state.role,
    },
  });
});

adminRoutes.get("/health", adminAuthMiddleware, async (c) => {
  const checks: Record<string, unknown> = {
    database: false,
    tables: {} as Record<string, { exists: boolean; rows: number | null }>,
  };
  try {
    await query("SELECT 1");
    checks.database = true;
    for (const table of REQUIRED_TABLES) {
      const existsRes = await query<{ c: string }>(
        `SELECT COUNT(*) AS c FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name = $1`,
        [table]
      );
      const exists = Number(existsRes.rows[0]?.c) > 0;
      let rows: number | null = null;
      if (exists) {
        const countRes = await query<{ c: string }>(`SELECT COUNT(*) AS c FROM ${table}`);
        rows = Number(countRes.rows[0]?.c);
      }
      (checks.tables as Record<string, { exists: boolean; rows: number | null }>)[table] =
        { exists, rows };
    }
    return c.json({ ok: true, checks });
  } catch (err) {
    return c.json({ ok: false, error: dbErrorMessage(err), checks }, 500);
  }
});

const protectedAdmin = new Hono();
protectedAdmin.use("*", adminAuthMiddleware);
protectedAdmin.route("/users", adminUsersRoutes);
protectedAdmin.route("/ingredients", adminIngredientsRoutes);
protectedAdmin.route("/activity", adminActivityRoutes);
adminRoutes.route("/", protectedAdmin);

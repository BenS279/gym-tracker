import { Hono } from "hono";
import { dbErrorMessage, routeErrorMessage } from "../../config.js";
import { query } from "../../db.js";
import {
  fetchUserAuthState,
  fetchUserCredentialsByUsername,
  userAuthStateAllowsLogin,
} from "../../lib/user-auth-state.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { verifyPassword } from "../../lib/password.js";
import { checkLoginRateLimit } from "../../lib/rate-limit.js";
import { issueAuthSession } from "../../lib/auth-session.js";
import { apexAdminHostMiddleware } from "../../middleware/apex-admin-host.js";
import { adminAuthMiddleware, getAdminId } from "../../middleware/admin-auth.js";
import { usersHasLastLoginAt } from "../../lib/db-schema.js";
import { recordLoginEvent } from "../../services/login-events.js";
import { touchUserActive } from "../../services/user-activity.js";
import { adminActivityRoutes } from "./activity.js";
import { adminBillingRoutes } from "./billing.js";
import { adminExerciseSubmissionsRoutes } from "./exercise-submissions.js";
import { adminExercisesRoutes } from "./exercises.js";
import { adminIngredientSubmissionsRoutes } from "./ingredient-submissions.js";
import { adminIngredientsRoutes } from "./ingredients.js";
import { adminUsersRoutes } from "./users.js";
import { adminLoadTestRoutes } from "./load-test.js";

const REQUIRED_TABLES = [
  "users",
  "ingredient_catalog",
  "food_register",
  "daily_log",
  "login_events",
  "admin_audit_log",
] as const;

export const adminRoutes = new Hono();

adminRoutes.use("*", apexAdminHostMiddleware);

adminRoutes.post("/login", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const username = String(body.username ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "").trim();

    if (!username || !password) {
      jsonError(400, "Username and password are required.");
    }

    const ip =
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
      c.req.header("x-real-ip") ||
      null;
    const rate = checkLoginRateLimit(ip, username);
    if (!rate.allowed) {
      return c.json({ error: "Too many login attempts. Try again later." }, 429);
    }

    const user = await fetchUserCredentialsByUsername(username);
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
    const state = await fetchUserAuthState(user.id);
    if (!state || !userAuthStateAllowsLogin(state)) {
      return c.json({ error: "This account is not available." }, 403);
    }

    if (await usersHasLastLoginAt()) {
      await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
    }
    await touchUserActive(user.id);

    const session = await issueAuthSession(c, {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
    });

    return c.json({
      token: session.token,
      expiresIn: session.expiresIn,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        role: user.role,
      },
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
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
protectedAdmin.route("/ingredient-submissions", adminIngredientSubmissionsRoutes);
protectedAdmin.route("/exercises", adminExercisesRoutes);
protectedAdmin.route("/exercise-submissions", adminExerciseSubmissionsRoutes);
protectedAdmin.route("/activity", adminActivityRoutes);
protectedAdmin.route("/billing", adminBillingRoutes);
protectedAdmin.route("/load-test", adminLoadTestRoutes);
adminRoutes.route("/", protectedAdmin);

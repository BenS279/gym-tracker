import { Hono } from "hono";
import { dbErrorMessage, routeErrorMessage } from "../../config.js";
import { query } from "../../db.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { issueAuthSession } from "../../lib/auth-session.js";
import { apexAdminHostMiddleware } from "../../middleware/apex-admin-host.js";
import { adminAuthMiddleware, getAdminId } from "../../middleware/admin-auth.js";
import { usersHasLastLoginAt } from "../../lib/db-schema.js";
import { fetchUserAuthState } from "../../lib/user-auth-state.js";
import { attemptLogin } from "../../services/login-attempt.js";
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
    const result = await attemptLogin(c, body.username, body.password, {
      requireAdmin: true,
      checkPortal: false,
    });

    if (!result.ok) {
      return c.json({ error: result.message }, result.status as 400 | 401 | 403 | 429);
    }

    const user = result.user;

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

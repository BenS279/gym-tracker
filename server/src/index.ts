import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { appCors } from "./lib/cors.js";
import { HTTPException } from "hono/http-exception";
import { dbErrorMessage } from "./config.js";
import { query } from "./db.js";
import { cardioTargetsRoutes } from "./routes/cardio-targets.js";
import { checkInFormRoutes } from "./routes/check-in-form.js";
import { weeklyCheckInFormRoutes } from "./routes/weekly-check-in-form.js";
import { weeklyCheckInRoutes } from "./routes/weekly-check-in.js";
import { coachingRoadmapRoutes } from "./routes/coaching-roadmap.js";
import { dailyLogRoutes } from "./routes/daily-log.js";
import { ingredientsRoutes } from "./routes/ingredients.js";
import { restDayMealsRoutes } from "./routes/rest-day-meals.js";
import { supplementsRoutes } from "./routes/supplements.js";
import { themeRoutes } from "./routes/theme.js";
import { mealTemplatesRoutes } from "./routes/meal-templates.js";
import { trainingDayMealsRoutes } from "./routes/training-day-meals.js";
import { exercisesRoutes } from "./routes/exercises.js";
import { workoutPreferencesRoutes } from "./routes/workout-preferences.js";
import { workoutProgramsRoutes } from "./routes/workout-programs.js";
import { workoutSessionsRoutes } from "./routes/workout-sessions.js";
import { authRoutes } from "./routes/auth.js";
import { clearDataRoutes } from "./routes/clear-data.js";
import { authMiddleware } from "./middleware/auth.js";
import { adminRoutes } from "./routes/admin/index.js";
import { coachRoutes } from "./routes/coach/index.js";
import { adminStaticStatus, mountAdminStatic } from "./lib/admin-static.js";
import { coachStaticStatus, mountCoachStatic } from "./lib/coach-static.js";
import { getSchemaHealth, schemaMigrationHint } from "./lib/db-schema.js";
import { jwtSecretConfigured } from "./lib/jwt-secret.js";

const REQUIRED_TABLES = [
  "daily_log",
  "training_day_meals",
  "rest_day_meals",
  "meal_templates",
  "ingredient_catalog",
  "supplements",
  "check_in_form",
  "cardio_targets",
  "app_theme",
  "coaching_roadmap",
  "exercise_catalog",
  "workout_programs",
  "workout_preferences",
  "users",
] as const;

/** Set to `/api` on DigitalOcean so the static site can use `/` on the same domain. */
const API_PREFIX = (process.env.API_PATH_PREFIX ?? "").replace(/\/$/, "");

const api = new Hono();

api.use("*", appCors);

api.onError((err, c) => {
  if (err instanceof HTTPException) {
    return err.getResponse();
  }
  console.error(err);
  return c.json({ error: dbErrorMessage(err) }, 500);
});

api.get("/health", async (c) => {
  const checks: Record<string, unknown> = {
    node: true,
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

    const schema = await getSchemaHealth();
    checks.schema = schema;
    const migrateHint = schemaMigrationHint(schema);
    if (migrateHint) {
      checks.migrate = migrateHint;
    }

    const adminStatic = adminStaticStatus();
    const coachStatic = coachStaticStatus();
    checks.jwt_secret = jwtSecretConfigured();

    checks.portals = {
      admin: {
        enabled: adminStatic.enabled,
        dist: adminStatic.distDir,
        indexExists: adminStatic.distDir
          ? fs.existsSync(path.join(adminStatic.distDir, "index.html"))
          : false,
      },
      coach: {
        enabled: coachStatic.enabled,
        dist: coachStatic.distDir,
        indexExists: coachStatic.distDir
          ? fs.existsSync(path.join(coachStatic.distDir, "index.html"))
          : false,
      },
    };

    return c.json({ ok: true, checks });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Health check failed.";
    return c.json({ ok: false, error: message, checks }, 500);
  }
});

api.get("/", (c) =>
  c.json({
    name: "Gym Tracker API",
    status: "dev",
    health: API_PREFIX ? `${API_PREFIX}/health` : "/health",
  })
);

api.route("/auth", authRoutes);

const phpRoutes: Array<[string, Hono]> = [
  ["/daily-log.php", dailyLogRoutes],
  ["/check-in-form.php", checkInFormRoutes],
  ["/weekly-check-in-form.php", weeklyCheckInFormRoutes],
  ["/weekly-check-in.php", weeklyCheckInRoutes],
  ["/ingredients.php", ingredientsRoutes],
  ["/supplements.php", supplementsRoutes],
  ["/theme.php", themeRoutes],
  ["/cardio-targets.php", cardioTargetsRoutes],
  ["/coaching-roadmap.php", coachingRoadmapRoutes],
  ["/training-day-meals.php", trainingDayMealsRoutes],
  ["/meal-templates.php", mealTemplatesRoutes],
  ["/rest-day-meals.php", restDayMealsRoutes],
  ["/exercises.php", exercisesRoutes],
  ["/workout-programs.php", workoutProgramsRoutes],
  ["/workout-preferences.php", workoutPreferencesRoutes],
  ["/workout-sessions.php", workoutSessionsRoutes],
  ["/clear-data.php", clearDataRoutes],
];

function mountProtectedRoute(basePath: string, routes: Hono): void {
  const protectedApp = new Hono();
  protectedApp.use("*", authMiddleware);
  protectedApp.route("/", routes);
  api.route(basePath, protectedApp);
}

for (const [path, routes] of phpRoutes) {
  mountProtectedRoute(path, routes);
}

if (API_PREFIX) {
  api.route("/admin", adminRoutes);
  api.route("/coach", coachRoutes);
}

api.all("*", (c) => c.json({ error: "Not found." }, 404));

const root = new Hono();

// Admin API before admin SPA — /admin/* would otherwise return HTML for /admin/api/*.
if (!API_PREFIX) {
  const adminApi = new Hono();
  adminApi.use("*", appCors);
  adminApi.route("/", adminRoutes);
  root.route("/admin/api", adminApi);

  const coachApi = new Hono();
  coachApi.use("*", appCors);
  coachApi.route("/", coachRoutes);
  root.route("/coach/api", coachApi);
}

const adminStatic = mountAdminStatic(root);
const coachStatic = mountCoachStatic(root);
if (adminStatic) {
  console.log("Admin UI static serving enabled at /admin/");
} else if (process.env.NODE_ENV === "production") {
  console.warn(
    "Admin UI not mounted — build portals and run: node scripts/copy-portal-static.mjs"
  );
}
if (coachStatic) {
  console.log("Coach UI static serving enabled at /coach/");
} else if (process.env.NODE_ENV === "production") {
  console.warn(
    "Coach UI not mounted — build portals and run: node scripts/copy-portal-static.mjs"
  );
}

if (API_PREFIX) {
  root.route(API_PREFIX, api);
} else {
  root.route("/", api);
}

const port = Number(process.env.PORT) || 3000;
const listenPath = API_PREFIX || "/";

if (process.env.NODE_ENV === "production" && !jwtSecretConfigured()) {
  console.error(
    "JWT_SECRET is not set — login will fail. Set it in App Platform → Web Service → Environment Variables."
  );
}

console.log(`Gym Tracker API listening on http://localhost:${port}${listenPath}`);

serve({ fetch: root.fetch, port });

import "dotenv/config";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { dbErrorMessage } from "./config.js";
import { query } from "./db.js";
import { cardioTargetsRoutes } from "./routes/cardio-targets.js";
import { checkInFormRoutes } from "./routes/check-in-form.js";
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

const app = new Hono();

app.use(
  "*",
  cors({
    origin: (origin) => {
      if (origin && /^https?:\/\//i.test(origin)) {
        return origin;
      }
      return "*";
    },
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Dev-Date"],
    maxAge: 86400,
  })
);

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return err.getResponse();
  }
  console.error(err);
  return c.json({ error: dbErrorMessage(err) }, 500);
});

app.get("/health", async (c) => {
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

    return c.json({ ok: true, checks });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Health check failed.";
    return c.json({ ok: false, error: message, checks }, 500);
  }
});

app.get("/", (c) =>
  c.json({
    name: "Gym Tracker API",
    status: "dev",
    health: "/health",
  })
);

app.route("/auth", authRoutes);

const phpRoutes: Array<[string, Hono]> = [
  ["/daily-log.php", dailyLogRoutes],
  ["/check-in-form.php", checkInFormRoutes],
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
  app.route(basePath, protectedApp);
}

for (const [path, routes] of phpRoutes) {
  mountProtectedRoute(path, routes);
}

app.all("*", (c) => c.json({ error: "Not found." }, 404));

const port = Number(process.env.PORT) || 3000;

console.log(`Gym Tracker API listening on http://localhost:${port}`);

serve({ fetch: app.fetch, port });

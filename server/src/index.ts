import "dotenv/config";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { appCors } from "./lib/cors.js";
import { HTTPException } from "hono/http-exception";
import { dbErrorMessage } from "./config.js";
import { cardioTargetsRoutes } from "./routes/cardio-targets.js";
import { checkInFormRoutes } from "./routes/check-in-form.js";
import { weeklyCheckInFormRoutes } from "./routes/weekly-check-in-form.js";
import { weeklyCheckInRoutes } from "./routes/weekly-check-in.js";
import { coachingRoadmapRoutes } from "./routes/coaching-roadmap.js";
import { dailyLogRoutes } from "./routes/daily-log.js";
import { dailyNutritionLogRoutes } from "./routes/daily-nutrition-log.js";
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
import { clientAppConfigRoutes } from "./routes/client-app-config.js";
import { publicPortalRoutes } from "./routes/public-portal.js";
import { publicSiteConfigRoutes } from "./routes/public-site-config.js";
import { messagesRoutes } from "./routes/messages.js";
import { notificationsRoutes } from "./routes/notifications.js";
import { pushRoutes } from "./routes/push.js";
import { bodyMeasurementsRoutes } from "./routes/body-measurements.js";
import { pedTrackerRoutes } from "./routes/ped-tracker.js";
import { coachResourcesRoutes } from "./routes/coach-resources.js";
import { challengesRoutes } from "./routes/challenges.js";
import { authMiddleware } from "./middleware/auth.js";
import { adminRoutes } from "./routes/admin/index.js";
import { coachRoutes } from "./routes/coach/index.js";
import { stripeWebhookRoutes } from "./routes/webhooks/stripe.js";
import { mountAdminStatic } from "./lib/admin-static.js";
import { mountCoachStatic } from "./lib/coach-static.js";
import { jwtSecretConfigured } from "./lib/jwt-secret.js";
import {
  bodyLimitMiddleware,
  securityHeadersMiddleware,
} from "./middleware/security.js";
import {
  detailedHealthCheck,
  healthSecretAuthorized,
  publicHealthCheck,
} from "./lib/health.js";
import { refreshBillingSettingsCache } from "./lib/stripe-config.js";
import { processCheckInReminders } from "./services/check-in-reminders.js";

/** Set to `/api` on DigitalOcean so the static site can use `/` on the same domain. */
const API_PREFIX = (process.env.API_PATH_PREFIX ?? "").replace(/\/$/, "");

const api = new Hono();

api.use("*", securityHeadersMiddleware);
api.use("*", bodyLimitMiddleware);
api.use("*", appCors);

api.onError((err, c) => {
  if (err instanceof HTTPException) {
    return err.getResponse();
  }
  console.error(err);
  return c.json({ error: dbErrorMessage(err) }, 500);
});

api.get("/health", async (c) => {
  const result = await publicHealthCheck();
  return c.json(result, result.ok ? 200 : 503);
});

api.get("/health/detailed", async (c) => {
  if (!healthSecretAuthorized(c.req.header("Authorization"))) {
    return c.json({ error: "Unauthorized." }, 401);
  }
  try {
    const payload = await detailedHealthCheck();
    return c.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Health check failed.";
    return c.json({ ok: false, error: message }, 500);
  }
});

api.get("/", (c) =>
  c.json({
    name: "YourPT.app API",
    status: "ok",
    health: API_PREFIX ? `${API_PREFIX}/health` : "/health",
  })
);

api.route("/auth", authRoutes);
api.route("/webhooks/stripe", stripeWebhookRoutes);
api.route("/public/portal", publicPortalRoutes);
api.route("/public/site-config", publicSiteConfigRoutes);

const phpRoutes: Array<[string, Hono]> = [
  ["/daily-log.php", dailyLogRoutes],
  ["/daily-nutrition-log.php", dailyNutritionLogRoutes],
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
  ["/client-app-config.php", clientAppConfigRoutes],
  ["/messages.php", messagesRoutes],
  ["/notifications.php", notificationsRoutes],
  ["/push.php", pushRoutes],
  ["/body-measurements.php", bodyMeasurementsRoutes],
  ["/ped-tracker.php", pedTrackerRoutes],
  ["/coach-resources.php", coachResourcesRoutes],
  ["/challenges.php", challengesRoutes],
];

function mountProtectedRoute(basePath: string, routes: Hono): void {
  const protectedApp = new Hono();
  protectedApp.use("*", authMiddleware);
  protectedApp.route("/", routes);
  api.route(basePath, protectedApp);
}

for (const [path, routes] of phpRoutes) {
  if (path === "/push.php") {
    api.route(path, routes);
  } else {
    mountProtectedRoute(path, routes);
  }
}

if (API_PREFIX) {
  api.route("/admin", adminRoutes);
  api.route("/coach", coachRoutes);
}

api.all("*", (c) => c.json({ error: "Not found." }, 404));

const root = new Hono();
root.use("*", securityHeadersMiddleware);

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

mountAdminStatic(root);
mountCoachStatic(root);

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

console.log(`YourPT.app API listening on http://localhost:${port}${listenPath}`);

void refreshBillingSettingsCache().catch((err) => {
  console.warn("Billing settings cache not loaded:", err instanceof Error ? err.message : err);
});

const REMINDER_INTERVAL_MS = 15 * 60 * 1000;
void processCheckInReminders().catch((err) => {
  console.warn("Check-in reminder pass failed:", err instanceof Error ? err.message : err);
});
setInterval(() => {
  void processCheckInReminders().catch((err) => {
    console.warn("Check-in reminder pass failed:", err instanceof Error ? err.message : err);
  });
}, REMINDER_INTERVAL_MS);

serve({ fetch: root.fetch, port });

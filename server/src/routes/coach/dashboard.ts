import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { rethrowHttpException } from "../../lib/http.js";
import { coachPortalAuthMiddleware, getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { getCoachDashboard } from "../../services/coach-dashboard.js";

export const coachDashboardRoutes = new Hono();

coachDashboardRoutes.use("*", coachPortalAuthMiddleware);

coachDashboardRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  try {
    const payload = await getCoachDashboard(coachId, isAdmin);
    return c.json(payload);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

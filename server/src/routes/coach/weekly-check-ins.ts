import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { rethrowHttpException } from "../../lib/http.js";
import {
  coachPortalAuthMiddleware,
  getCoachRole,
  getCoachUserId,
} from "../../middleware/coach-auth.js";
import { listCoachWeeklyCheckIns } from "../../services/weekly-check-in.js";

export const coachWeeklyCheckInsRoutes = new Hono();

coachWeeklyCheckInsRoutes.use("*", coachPortalAuthMiddleware);

coachWeeklyCheckInsRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const weeks = Math.trunc(Number(c.req.query("weeks") || 12));
  const limit = Math.trunc(Number(c.req.query("limit") || 80));

  try {
    const submissions = await listCoachWeeklyCheckIns(coachId, isAdmin, {
      weeks,
      limit,
      unreviewedOnly: true,
    });
    return c.json({ submissions });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import {
  coachPortalAuthMiddleware,
  getCoachRole,
  getCoachUserId,
} from "../../middleware/coach-auth.js";
import {
  getSharedFormTemplates,
  saveWeeklyCheckInDay,
} from "../../services/check-in-form-templates.js";
import { listCoachWeeklyCheckIns } from "../../services/weekly-check-in.js";

export const coachWeeklyCheckInsRoutes = new Hono();

coachWeeklyCheckInsRoutes.use("*", coachPortalAuthMiddleware);

coachWeeklyCheckInsRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const weeks = Math.trunc(Number(c.req.query("weeks") || 12));
  const limit = Math.trunc(Number(c.req.query("limit") || 80));

  try {
    const [submissions, templates] = await Promise.all([
      listCoachWeeklyCheckIns(coachId, isAdmin, { weeks, limit }),
      getSharedFormTemplates(),
    ]);
    return c.json({
      submissions,
      weeklyCheckInDay: templates.weeklyCheckInDay,
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachWeeklyCheckInsRoutes.patch("/settings", async (c) => {
  try {
    const body = await parseJsonBody(c);
    if (body.weeklyCheckInDay == null) {
      return c.json({ error: "weeklyCheckInDay is required." }, 400);
    }
    return c.json(await saveWeeklyCheckInDay(Number(body.weeklyCheckInDay)));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

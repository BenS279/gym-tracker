import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { rethrowHttpException } from "../../lib/http.js";
import { coachPortalAuthMiddleware, getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { listCoachCheckIns } from "../../services/coach-check-ins.js";

export const coachCheckInsRoutes = new Hono();

coachCheckInsRoutes.use("*", coachPortalAuthMiddleware);

coachCheckInsRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const days = Math.trunc(Number(c.req.query("days") || 30));
  const limit = Math.trunc(Number(c.req.query("limit") || 50));
  const submittedOnly = c.req.query("submittedOnly") !== "0";

  try {
    const submissions = await listCoachCheckIns(coachId, isAdmin, {
      days: Number.isFinite(days) && days > 0 ? days : 30,
      limit: Number.isFinite(limit) && limit > 0 ? limit : 50,
      submittedOnly,
    });
    return c.json({ submissions });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

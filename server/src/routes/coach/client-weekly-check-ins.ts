import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import {
  getClientWeeklyCheckInDay,
  saveClientWeeklyCheckInDay,
} from "../../services/coaching-access.js";
import {
  listClientWeeklyCheckIns,
  markWeeklyCheckInReviewed,
} from "../../services/weekly-check-in.js";

export const clientWeeklyCheckInsRoutes = new Hono();

clientWeeklyCheckInsRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  const limit = Math.trunc(Number(c.req.query("limit") || 26));

  try {
    const [submissions, weeklyCheckInDay] = await Promise.all([
      listClientWeeklyCheckIns(coachId, clientId, isAdmin, { limit }),
      getClientWeeklyCheckInDay(clientId),
    ]);
    return c.json({
      submissions,
      weeklyCheckInDay,
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientWeeklyCheckInsRoutes.post("/review", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    const body = await parseJsonBody(c);
    const weekStart = String(body.weekStart ?? "").trim();
    if (!weekStart) {
      return c.json({ error: "weekStart is required." }, 400);
    }
    const entry = await markWeeklyCheckInReviewed(coachId, clientId, isAdmin, weekStart);
    return c.json({ entry });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientWeeklyCheckInsRoutes.patch("/settings", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    const body = await parseJsonBody(c);
    if (body.weeklyCheckInDay == null) {
      return c.json({ error: "weeklyCheckInDay is required." }, 400);
    }
    return c.json(
      await saveClientWeeklyCheckInDay(
        coachId,
        clientId,
        isAdmin,
        Number(body.weeklyCheckInDay)
      )
    );
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

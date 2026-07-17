import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import {
  getClientCheckInReminderSettings,
  saveClientCheckInReminderSettings,
} from "../../services/check-in-reminders.js";

export const clientCheckInRemindersRoutes = new Hono();

clientCheckInRemindersRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    const { assertCoachCanAccessClient } = await import("../../services/coaching-access.js");
    await assertCoachCanAccessClient(coachId, clientId, isAdmin);
    return c.json({ settings: await getClientCheckInReminderSettings(clientId) });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientCheckInRemindersRoutes.patch("/", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    const body = await parseJsonBody(c);
    const settings = await saveClientCheckInReminderSettings(coachId, clientId, isAdmin, body);
    return c.json({ settings });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

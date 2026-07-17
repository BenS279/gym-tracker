import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { authMiddleware, getAuthUserId } from "../middleware/auth.js";
import {
  listUserNotifications,
  markNotificationsRead,
} from "../services/user-notifications.js";
import { processCheckInRemindersForUser } from "../services/check-in-reminders.js";

export const notificationsRoutes = new Hono();

notificationsRoutes.use("*", authMiddleware);

notificationsRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    await processCheckInRemindersForUser(userId);
    const limit = Number(c.req.query("limit") ?? "30");
    const data = await listUserNotifications(userId, limit);
    return c.json(data);
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

notificationsRoutes.patch("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const ids = Array.isArray(body.ids)
      ? body.ids.map((id) => Number(id)).filter((id) => Number.isFinite(id))
      : undefined;
    const result = await markNotificationsRead(userId, {
      ids,
      all: body.all === true,
    });
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

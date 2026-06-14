import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { getDevDateHeader, jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import {
  getBodyMeasurementsForDate,
  listBodyMeasurements,
  saveBodyMeasurements,
} from "../services/body-measurements.js";

function parseDateParam(raw: string | undefined): string | null {
  if (raw == null) return null;
  const date = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    jsonError(400, "Invalid date format. Use YYYY-MM-DD.");
  }
  return date;
}

export const bodyMeasurementsRoutes = new Hono();

bodyMeasurementsRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  const date = parseDateParam(c.req.query("date"));
  try {
    if (date) {
      const data = await getBodyMeasurementsForDate(userId, date);
      return c.json(data);
    }
    return c.json(await listBodyMeasurements(userId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

bodyMeasurementsRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  const date = parseDateParam(c.req.query("date"));
  if (!date) return c.json({ error: "Missing date query parameter." }, 400);

  const today = effectiveTodayIso(getDevDateHeader(c));
  if (date > today) {
    return c.json({ error: "You cannot log measurements for a future date." }, 400);
  }

  try {
    const body = await parseJsonBody(c);
    const data = await saveBodyMeasurements(userId, date, body);
    return c.json(data);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

bodyMeasurementsRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

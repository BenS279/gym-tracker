import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { getDevDateHeader, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import {
  getWeeklyCheckIn,
  listWeeklyCheckInsForUser,
  resolveWeekStart,
  saveWeeklyCheckIn,
} from "../services/weekly-check-in.js";

export const weeklyCheckInRoutes = new Hono();

weeklyCheckInRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  const week = c.req.query("week");
  const listAll = c.req.query("list") === "1";
  const todayIso = effectiveTodayIso(getDevDateHeader(c));

  try {
    if (listAll) {
      const entries = await listWeeklyCheckInsForUser(userId);
      return c.json({ entries });
    }
    const weekStart = resolveWeekStart(week, todayIso);
    const { entry } = await getWeeklyCheckIn(userId, weekStart);
    return c.json({ entry, weekStart });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

weeklyCheckInRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  const todayIso = effectiveTodayIso(getDevDateHeader(c));

  try {
    const body = await parseJsonBody(c);
    const weekStart = resolveWeekStart(
      typeof body.weekStart === "string" ? body.weekStart : undefined,
      todayIso
    );
    const result = await saveWeeklyCheckIn(userId, weekStart, body);
    return c.json({ ...result, weekStart });
  } catch (err) {
    rethrowHttpException(err);
    if (err instanceof Error && /photo|image|Invalid photo/i.test(err.message)) {
      return c.json({ error: err.message }, 400);
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

weeklyCheckInRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

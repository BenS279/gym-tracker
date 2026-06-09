import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { getDevDateHeader, jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { upsertUserJson } from "../lib/upsert.js";
import {
  appendRoadmapChangeNotes,
  diffSupplementChanges,
  type SupplementEntry,
} from "../services/roadmap-change-notes.js";
import { sanitizeSupplements } from "../lib/supplements-payload.js";

export const supplementsRoutes = new Hono();

supplementsRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const res = await query<{ supplements_json: unknown }>(
      "SELECT supplements_json FROM supplements WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    const decoded = res.rows[0]?.supplements_json;
    return c.json({ supplements: Array.isArray(decoded) ? decoded : [] });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

supplementsRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const supplements = sanitizeSupplements(body.supplements ?? []);
    const devDateHeader = getDevDateHeader(c);
    const todayIso = effectiveTodayIso(devDateHeader);

    const prevRes = await query<{ supplements_json: unknown }>(
      "SELECT supplements_json FROM supplements WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    const rawPrev = prevRes.rows[0]?.supplements_json;
    const previous: SupplementEntry[] | null = Array.isArray(rawPrev)
      ? sanitizeSupplements(rawPrev)
      : null;

    const changeLines = diffSupplementChanges(previous, supplements, todayIso);
    if (changeLines.length > 0) {
      await appendRoadmapChangeNotes(userId, changeLines, devDateHeader);
    }

    await upsertUserJson("supplements", userId, supplements);
    return c.json({ supplements });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

supplementsRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

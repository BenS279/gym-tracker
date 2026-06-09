import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { query } from "../../db.js";
import { getDevDateHeader, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { upsertUserJson } from "../../lib/upsert.js";
import { effectiveTodayIso } from "../../lib/dates.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";
import {
  appendRoadmapChangeNotes,
  diffSupplementChanges,
  type SupplementEntry,
} from "../../services/roadmap-change-notes.js";
import { sanitizeSupplements } from "../../lib/supplements-payload.js";

export const clientSupplementsRoutes = new Hono();

clientSupplementsRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const res = await query<{ supplements_json: unknown }>(
      "SELECT supplements_json FROM supplements WHERE user_id = $1 LIMIT 1",
      [clientId]
    );
    const decoded = res.rows[0]?.supplements_json;
    return c.json({ supplements: Array.isArray(decoded) ? decoded : [] });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientSupplementsRoutes.post("/", async (c) => {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const body = await parseJsonBody(c);
    const supplements = sanitizeSupplements(body.supplements ?? []);
    const devDateHeader = getDevDateHeader(c);
    const todayIso = effectiveTodayIso(devDateHeader);

    const prevRes = await query<{ supplements_json: unknown }>(
      "SELECT supplements_json FROM supplements WHERE user_id = $1 LIMIT 1",
      [clientId]
    );
    const rawPrev = prevRes.rows[0]?.supplements_json;
    const previous: SupplementEntry[] | null = Array.isArray(rawPrev)
      ? sanitizeSupplements(rawPrev)
      : null;

    const changeLines = diffSupplementChanges(previous, supplements, todayIso);
    if (changeLines.length > 0) {
      await appendRoadmapChangeNotes(clientId, changeLines, devDateHeader);
    }

    await upsertUserJson("supplements", clientId, supplements);
    return c.json({ supplements });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

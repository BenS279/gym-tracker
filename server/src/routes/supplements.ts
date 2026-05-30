import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { getDevDateHeader, jsonError, parseJsonBody } from "../lib/http.js";
import { upsertUserJson } from "../lib/upsert.js";
import {
  appendRoadmapChangeNotes,
  diffSupplementChanges,
  type SupplementEntry,
} from "../services/roadmap-change-notes.js";

function sanitizeSupplements(items: unknown) {
  if (!Array.isArray(items)) {
    jsonError(400, "supplements must be an array.");
  }
  const out: Array<{ name: string; dosage: string; whenToTake: string }> = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      jsonError(400, "Each supplement must be an object.");
    }
    const row = item as Record<string, unknown>;
    const name = String(row.name ?? "").trim();
    const dosage = String(row.dosage ?? "").trim();
    const whenToTake = String(row.whenToTake ?? "").trim();
    if (!name && !dosage && !whenToTake) continue;
    if (!name) {
      jsonError(400, "Each supplement needs a name.");
    }
    out.push({
      name: name.slice(0, 120),
      dosage: dosage.slice(0, 80),
      whenToTake: whenToTake.slice(0, 120),
    });
  }
  return out;
}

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
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

supplementsRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

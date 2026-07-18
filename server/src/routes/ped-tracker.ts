import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { pedBloodworkTableExists } from "../lib/db-schema.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { getDevDateHeader, jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { getAuthUserId } from "../middleware/auth.js";
import {
  comparePedBloodwork,
  deletePedBloodwork,
  getPedBloodworkForDate,
  getPedCompoundCatalog,
  listPedBloodwork,
  planPedBloodwork,
  savePedBloodwork,
} from "../services/ped-tracker.js";
import { PED_COMPOUND_BY_ID, type PedCompoundDose } from "../lib/ped-compounds.js";

function parseDateParam(raw: string | undefined): string | null {
  if (raw == null) return null;
  const date = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    jsonError(400, "Invalid date format. Use YYYY-MM-DD.");
  }
  return date;
}

function parsePlannedCompounds(body: Record<string, unknown>): PedCompoundDose[] {
  const raw = body.plannedCompounds;
  if (!Array.isArray(raw)) {
    jsonError(400, "plannedCompounds must be an array.");
  }
  const compounds = raw
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const row = item as Record<string, unknown>;
      const compoundId = String(row.compoundId ?? "").trim();
      if (!PED_COMPOUND_BY_ID.has(compoundId as never)) return null;
      const dose = Number(row.dose);
      if (!Number.isFinite(dose) || dose <= 0 || dose > 5000) return null;
      return { compoundId: compoundId as PedCompoundDose["compoundId"], dose: Math.round(dose * 10) / 10 };
    })
    .filter((item): item is PedCompoundDose => Boolean(item));
  return compounds;
}

export const pedTrackerRoutes = new Hono();

async function assertPedTrackerReady(): Promise<void> {
  if (!(await pedBloodworkTableExists())) {
    jsonError(
      503,
      "PED tracker is not set up yet. Run: cd server && npm run db:migrate (043_ped_tracker.sql)"
    );
  }
}

pedTrackerRoutes.get("/compounds", async (c) => {
  return c.json(getPedCompoundCatalog());
});

pedTrackerRoutes.get("/compare", async (c) => {
  const userId = getAuthUserId(c);
  const dateA = parseDateParam(c.req.query("dateA"));
  const dateB = parseDateParam(c.req.query("dateB"));
  if (!dateA || !dateB) {
    return c.json({ error: "dateA and dateB query parameters are required." }, 400);
  }
  if (dateA === dateB) {
    return c.json({ error: "Choose two different dates to compare." }, 400);
  }
  try {
    await assertPedTrackerReady();
    return c.json(await comparePedBloodwork(userId, dateA, dateB));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  const date = parseDateParam(c.req.query("date"));
  try {
    await assertPedTrackerReady();
    if (date) {
      return c.json(await getPedBloodworkForDate(userId, date));
    }
    return c.json(await listPedBloodwork(userId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.post("/plan", async (c) => {
  const userId = getAuthUserId(c);
  try {
    await assertPedTrackerReady();
    const body = await parseJsonBody(c);
    const plannedCompounds = parsePlannedCompounds(body);
    const baselineDate =
      body.baselineDate != null && String(body.baselineDate).trim()
        ? parseDateParam(String(body.baselineDate))
        : null;
    return c.json(await planPedBloodwork(userId, plannedCompounds, baselineDate));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  const date = parseDateParam(c.req.query("date"));
  if (!date) return c.json({ error: "Missing date query parameter." }, 400);

  const today = effectiveTodayIso(getDevDateHeader(c));
  if (date > today) {
    return c.json({ error: "You cannot log bloodwork for a future date." }, 400);
  }

  try {
    await assertPedTrackerReady();
    const body = await parseJsonBody(c);
    const data = await savePedBloodwork(userId, date, body);
    return c.json(data);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.delete("/", async (c) => {
  const userId = getAuthUserId(c);
  const date = parseDateParam(c.req.query("date"));
  if (!date) return c.json({ error: "Missing date query parameter." }, 400);
  try {
    await assertPedTrackerReady();
    return c.json(await deletePedBloodwork(userId, date));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { pedBloodworkHasEntryIds, pedBloodworkTableExists } from "../lib/db-schema.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { getDevDateHeader, jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { getAuthUserId } from "../middleware/auth.js";
import {
  comparePedBloodwork,
  createPedBloodwork,
  deletePedBloodwork,
  getPedBloodworkById,
  getPedCompoundCatalog,
  listPedBloodwork,
  parseEntryId,
  planPedBloodwork,
  updatePedBloodwork,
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
  return raw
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
}

function parseBloodworkBody(body: Record<string, unknown>, fallbackDate?: string | null) {
  const date =
    body.date != null && String(body.date).trim()
      ? parseDateParam(String(body.date))
      : fallbackDate
        ? parseDateParam(fallbackDate)
        : null;
  if (!date) jsonError(400, "Missing or invalid date.");
  return { date, body };
}

function entryPayload(body: Record<string, unknown>) {
  return {
    entryName: body.entryName,
    labName: body.labName,
    bloodworkPhoto: body.bloodworkPhoto,
    hormones: body.hormones,
    hormoneUnits: body.hormoneUnits,
    bodyFatPercent: body.bodyFatPercent,
    compounds: body.compounds,
    pinsPerWeek: body.pinsPerWeek,
    notes: body.notes,
  };
}

export const pedTrackerRoutes = new Hono();

async function assertPedTrackerReady(): Promise<void> {
  if (!(await pedBloodworkTableExists())) {
    jsonError(
      503,
      "PED tracker needs setup. Run: cd server && npm run db:migrate (043_ped_tracker.sql)"
    );
  }
  if (!(await pedBloodworkHasEntryIds())) {
    jsonError(
      503,
      "PED tracker needs an upgrade. Run: cd server && npm run db:migrate (044_ped_bloodwork_entry_ids.sql)"
    );
  }
}

pedTrackerRoutes.get("/compounds", async (c) => {
  return c.json(getPedCompoundCatalog());
});

pedTrackerRoutes.get("/compare", async (c) => {
  const userId = getAuthUserId(c);
  const idA = parseEntryId(c.req.query("idA"));
  const idB = parseEntryId(c.req.query("idB"));
  if (!idA || !idB) {
    return c.json({ error: "idA and idB query parameters are required." }, 400);
  }
  if (idA === idB) {
    return c.json({ error: "Choose two different bloodwork entries to compare." }, 400);
  }
  try {
    await assertPedTrackerReady();
    return c.json(await comparePedBloodwork(userId, idA, idB));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  const id = parseEntryId(c.req.query("id"));
  try {
    await assertPedTrackerReady();
    if (id) {
      return c.json(await getPedBloodworkById(userId, id));
    }
    return c.json(await listPedBloodwork(userId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

function parseOptionalPinsPerWeek(body: Record<string, unknown>): number | null {
  if (body.pinsPerWeek == null || body.pinsPerWeek === "") return null;
  const n = Math.trunc(Number(body.pinsPerWeek));
  return Number.isFinite(n) && n >= 0 && n <= 21 ? n : null;
}

function parseOptionalBodyFatPercent(body: Record<string, unknown>): number | null {
  if (body.bodyFatPercent == null || body.bodyFatPercent === "") return null;
  const n = Number(body.bodyFatPercent);
  return Number.isFinite(n) && n >= 3 && n <= 60 ? Math.round(n * 10) / 10 : null;
}

pedTrackerRoutes.post("/plan", async (c) => {
  const userId = getAuthUserId(c);
  try {
    await assertPedTrackerReady();
    const body = await parseJsonBody(c);
    const plannedCompounds = parsePlannedCompounds(body);
    const scenario = {
      plannedCompounds,
      pinsPerWeek: parseOptionalPinsPerWeek(body),
      bodyFatPercent: parseOptionalBodyFatPercent(body),
    };
    return c.json(await planPedBloodwork(userId, scenario));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    await assertPedTrackerReady();
    const body = await parseJsonBody(c);
    const { date } = parseBloodworkBody(body);
    const today = effectiveTodayIso(getDevDateHeader(c));
    if (date > today) {
      return c.json({ error: "You cannot log bloodwork for a future date." }, 400);
    }
    return c.json(await createPedBloodwork(userId, date, entryPayload(body)));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.put("/", async (c) => {
  const userId = getAuthUserId(c);
  const id = parseEntryId(c.req.query("id"));
  if (!id) return c.json({ error: "Missing id query parameter." }, 400);
  try {
    await assertPedTrackerReady();
    const body = await parseJsonBody(c);
    const { date } = parseBloodworkBody(body);
    const today = effectiveTodayIso(getDevDateHeader(c));
    if (date > today) {
      return c.json({ error: "You cannot log bloodwork for a future date." }, 400);
    }
    return c.json(await updatePedBloodwork(userId, id, date, entryPayload(body)));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.delete("/", async (c) => {
  const userId = getAuthUserId(c);
  const id = parseEntryId(c.req.query("id"));
  if (!id) return c.json({ error: "Missing id query parameter." }, 400);
  try {
    await assertPedTrackerReady();
    return c.json(await deletePedBloodwork(userId, id));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pedTrackerRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

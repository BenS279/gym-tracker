import { query } from "../db.js";
import { jsonError } from "../lib/http.js";
import { assertSafePlainText } from "../lib/input-security.js";
import { validatePhotoDataUrl } from "../lib/photo-validation.js";
import {
  convertHormonesToCanonical,
  normalizeHormoneUnits,
  roundHormoneValue,
  type PedHormoneUnits,
} from "../lib/ped-hormone-units.js";
import {
  PED_COMPOUND_BY_ID,
  buildPersonalizedPedPlan,
  compareBloodworkEntries,
  type PedBloodworkEntry,
  type PedBloodworkHormones,
  type PedCompoundDose,
  type PedCompoundId,
} from "../lib/ped-compounds.js";

const HORMONE_KEYS: (keyof PedBloodworkHormones)[] = [
  "totalTestosterone",
  "freeTestosterone",
  "estradiol",
  "prolactin",
  "shbg",
  "lh",
  "fsh",
  "igf1",
];

const HORMONE_LIMITS: Record<
  keyof PedBloodworkHormones,
  { min: number; max: number; label: string }
> = {
  totalTestosterone: { min: 0, max: 10000, label: "totalTestosterone" },
  freeTestosterone: { min: 0, max: 500, label: "freeTestosterone" },
  estradiol: { min: 0, max: 500, label: "estradiol" },
  prolactin: { min: 0, max: 500, label: "prolactin" },
  shbg: { min: 0, max: 300, label: "shbg" },
  lh: { min: 0, max: 100, label: "lh" },
  fsh: { min: 0, max: 100, label: "fsh" },
  igf1: { min: 0, max: 1000, label: "igf1" },
};

function emptyHormones(): PedBloodworkHormones {
  return {
    totalTestosterone: null,
    freeTestosterone: null,
    estradiol: null,
    prolactin: null,
    shbg: null,
    lh: null,
    fsh: null,
    igf1: null,
  };
}

function sanitizeCompoundDose(raw: unknown): PedCompoundDose | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const compoundId = String(row.compoundId ?? "").trim() as PedCompoundId;
  if (!PED_COMPOUND_BY_ID.has(compoundId)) return null;
  const dose = Number(row.dose);
  if (!Number.isFinite(dose) || dose <= 0 || dose > 5000) return null;
  return { compoundId, dose: Math.round(dose * 10) / 10 };
}

function sanitizeHormones(raw: unknown, units: PedHormoneUnits): PedBloodworkHormones {
  const row =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const display = {} as PedBloodworkHormones;
  for (const key of HORMONE_KEYS) {
    if (row[key] == null || row[key] === "") {
      display[key] = null;
      continue;
    }
    const n = Number(row[key]);
    if (!Number.isFinite(n) || n < 0) {
      jsonError(400, `Invalid ${HORMONE_LIMITS[key].label}.`);
    }
    display[key] = roundHormoneValue(n);
  }
  return convertHormonesToCanonical(display, units);
}

function normalizeHormones(json: unknown): PedBloodworkHormones {
  if (!json || typeof json !== "object" || Array.isArray(json)) {
    return emptyHormones();
  }
  const row = json as Record<string, unknown>;
  const out = {} as PedBloodworkHormones;
  for (const key of HORMONE_KEYS) {
    const value = row[key];
    if (value == null || value === "") {
      out[key] = null;
      continue;
    }
    const n = Number(value);
    const limits = HORMONE_LIMITS[key];
    out[key] =
      Number.isFinite(n) && n >= limits.min && n <= limits.max
        ? roundHormoneValue(n)
        : null;
  }
  return out;
}

function normalizeCompounds(json: unknown): PedCompoundDose[] {
  if (!Array.isArray(json)) return [];
  return json
    .map((item) => sanitizeCompoundDose(item))
    .filter((item): item is PedCompoundDose => Boolean(item))
    .slice(0, 12);
}

function normalizeEntryPayload(date: string, json: unknown): Omit<PedBloodworkEntry, "id"> {
  const row =
    json && typeof json === "object" && !Array.isArray(json)
      ? (json as Record<string, unknown>)
      : {};
  let entryName: string | null = null;
  if (row.entryName != null && String(row.entryName).trim()) {
    try {
      entryName = assertSafePlainText(String(row.entryName), {
        maxLength: 80,
        allowEmpty: false,
        fieldName: "Blood test name",
      });
    } catch {
      entryName = String(row.entryName).trim().slice(0, 80);
    }
  }
  let labName: string | null = null;
  if (row.labName != null && String(row.labName).trim()) {
    try {
      labName = assertSafePlainText(String(row.labName), {
        maxLength: 80,
        allowEmpty: false,
        fieldName: "Lab name",
      });
    } catch {
      labName = String(row.labName).trim().slice(0, 80);
    }
  }
  let notes: string | null = null;
  if (row.notes != null && String(row.notes).trim()) {
    try {
      notes = assertSafePlainText(String(row.notes), {
        maxLength: 500,
        allowEmpty: false,
        fieldName: "Notes",
      });
    } catch {
      notes = String(row.notes).trim().slice(0, 500);
    }
  }
  let bloodworkPhoto: string | null = null;
  if (row.bloodworkPhoto != null && row.bloodworkPhoto !== "") {
    try {
      bloodworkPhoto = validatePhotoDataUrl(row.bloodworkPhoto);
    } catch {
      bloodworkPhoto = null;
    }
  }
  let bodyFatPercent: number | null = null;
  if (row.bodyFatPercent != null && row.bodyFatPercent !== "") {
    const n = Number(row.bodyFatPercent);
    if (Number.isFinite(n) && n >= 3 && n <= 60) {
      bodyFatPercent = Math.round(n * 10) / 10;
    }
  }
  let pinsPerWeek: number | null = null;
  if (row.pinsPerWeek != null && row.pinsPerWeek !== "") {
    const n = Math.trunc(Number(row.pinsPerWeek));
    if (Number.isFinite(n) && n >= 0 && n <= 21) {
      pinsPerWeek = n;
    }
  }

  const hormoneUnits = normalizeHormoneUnits(row.hormoneUnits);

  return {
    date,
    entryName,
    labName,
    bloodworkPhoto,
    hormones: normalizeHormones(row.hormones),
    hormoneUnits,
    bodyFatPercent,
    compounds: normalizeCompounds(row.compounds),
    pinsPerWeek,
    notes,
  };
}

function rowToEntry(row: { id: string | number; date: string; entry_json: unknown }): PedBloodworkEntry {
  const dateStr = String(row.date).slice(0, 10);
  return {
    id: String(row.id),
    ...normalizeEntryPayload(dateStr, row.entry_json),
  };
}

function entryJsonFromPayload(entry: Omit<PedBloodworkEntry, "id">): string {
  return JSON.stringify({
    entryName: entry.entryName,
    labName: entry.labName,
    bloodworkPhoto: entry.bloodworkPhoto,
    hormones: entry.hormones,
    hormoneUnits: entry.hormoneUnits,
    bodyFatPercent: entry.bodyFatPercent,
    compounds: entry.compounds,
    pinsPerWeek: entry.pinsPerWeek,
    notes: entry.notes,
  });
}

export function sanitizePedBloodworkPayload(
  date: string,
  body: Record<string, unknown>
): Omit<PedBloodworkEntry, "id"> {
  const hormoneUnits = normalizeHormoneUnits(body.hormoneUnits);
  const hormones = sanitizeHormones(body.hormones, hormoneUnits);
  const entry = normalizeEntryPayload(date, {
    ...body,
    hormones,
    hormoneUnits,
  });
  const hasHormone = HORMONE_KEYS.some((key) => entry.hormones[key] != null);
  const hasOther =
    entry.compounds.length > 0 ||
    entry.bodyFatPercent != null ||
    entry.pinsPerWeek != null ||
    entry.bloodworkPhoto != null ||
    Boolean(entry.notes?.trim()) ||
    Boolean(entry.labName?.trim()) ||
    Boolean(entry.entryName?.trim());
  if (!hasHormone && !hasOther) {
    jsonError(400, "Enter at least one hormone value, compound, photo, or note.");
  }
  return entry;
}

function parseEntryId(raw: string | undefined): string | null {
  if (raw == null) return null;
  const id = raw.trim();
  if (!/^\d+$/.test(id)) {
    jsonError(400, "Invalid bloodwork id.");
  }
  return id;
}

export async function getPedBloodworkById(userId: string, id: string) {
  const res = await query<{ id: string; date: string; entry_json: unknown }>(
    `SELECT id::text AS id, date::text AS date, entry_json
     FROM ped_bloodwork_log
     WHERE user_id = $1 AND id = $2::bigint
     LIMIT 1`,
    [userId, id]
  );
  const row = res.rows[0];
  if (!row) return { entry: null as PedBloodworkEntry | null };
  return { entry: rowToEntry(row) };
}

export async function listPedBloodwork(userId: string, limit = 60) {
  const res = await query<{ id: string; date: string; entry_json: unknown }>(
    `SELECT id::text AS id, date::text AS date, entry_json
     FROM ped_bloodwork_log
     WHERE user_id = $1
     ORDER BY date DESC, id DESC
     LIMIT $2`,
    [userId, limit]
  );
  return {
    entries: res.rows.map((row) => rowToEntry(row)),
  };
}

export async function createPedBloodwork(
  userId: string,
  date: string,
  body: Record<string, unknown>
) {
  const entry = sanitizePedBloodworkPayload(date, body);
  const res = await query<{ id: string; date: string; entry_json: unknown }>(
    `INSERT INTO ped_bloodwork_log (user_id, date, entry_json, updated_at)
     VALUES ($1, $2::date, $3::jsonb, NOW())
     RETURNING id::text AS id, date::text AS date, entry_json`,
    [userId, date, entryJsonFromPayload(entry)]
  );
  const row = res.rows[0];
  if (!row) jsonError(500, "Could not save bloodwork.");
  return { entry: rowToEntry(row) };
}

export async function updatePedBloodwork(
  userId: string,
  id: string,
  date: string,
  body: Record<string, unknown>
) {
  const entry = sanitizePedBloodworkPayload(date, body);
  const res = await query<{ id: string; date: string; entry_json: unknown }>(
    `UPDATE ped_bloodwork_log
     SET date = $3::date,
         entry_json = $4::jsonb,
         updated_at = NOW()
     WHERE user_id = $1 AND id = $2::bigint
     RETURNING id::text AS id, date::text AS date, entry_json`,
    [userId, id, date, entryJsonFromPayload(entry)]
  );
  const row = res.rows[0];
  if (!row) jsonError(404, "Bloodwork entry not found.");
  return { entry: rowToEntry(row) };
}

export async function deletePedBloodwork(userId: string, id: string) {
  const res = await query(
    `DELETE FROM ped_bloodwork_log WHERE user_id = $1 AND id = $2::bigint RETURNING id`,
    [userId, id]
  );
  if (!res.rows[0]) jsonError(404, "Bloodwork entry not found.");
  return { ok: true };
}

export async function comparePedBloodwork(userId: string, idA: string, idB: string) {
  const [a, b] = await Promise.all([
    getPedBloodworkById(userId, idA),
    getPedBloodworkById(userId, idB),
  ]);
  if (!a.entry) jsonError(404, "Bloodwork entry not found.");
  if (!b.entry) jsonError(404, "Bloodwork entry not found.");
  return compareBloodworkEntries(a.entry, b.entry);
}

export async function planPedBloodwork(
  userId: string,
  plannedCompounds: PedCompoundDose[],
  baselineId?: string | null
) {
  const list = await listPedBloodwork(userId, 100);
  let baseline: PedBloodworkEntry | null = null;
  if (baselineId) {
    const data = await getPedBloodworkById(userId, baselineId);
    baseline = data.entry;
  } else {
    baseline =
      list.entries.find((entry) =>
        Object.values(entry.hormones).some((value) => value != null)
      ) ??
      list.entries[0] ??
      null;
  }

  const compounds =
    plannedCompounds.length > 0 ? plannedCompounds : baseline?.compounds ?? [];
  if (!compounds.length) {
    jsonError(
      400,
      "Log bloodwork with compounds, or select planned compounds to estimate."
    );
  }

  return buildPersonalizedPedPlan(list.entries, baseline, compounds);
}

export function getPedCompoundCatalog() {
  return { compounds: [...PED_COMPOUND_BY_ID.values()] };
}

export { parseEntryId };

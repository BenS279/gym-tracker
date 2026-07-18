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
  buildPedPlanEstimate,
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

function normalizeEntry(date: string, json: unknown): PedBloodworkEntry {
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

export function sanitizePedBloodworkPayload(
  date: string,
  body: Record<string, unknown>
): PedBloodworkEntry {
  const hormoneUnits = normalizeHormoneUnits(body.hormoneUnits);
  const hormones = sanitizeHormones(body.hormones, hormoneUnits);
  const entry = normalizeEntry(date, {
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

export async function getPedBloodworkForDate(userId: string, date: string) {
  const res = await query<{ date: string; entry_json: unknown }>(
    `SELECT date::text AS date, entry_json
     FROM ped_bloodwork_log
     WHERE user_id = $1 AND date = $2::date
     LIMIT 1`,
    [userId, date]
  );
  const row = res.rows[0];
  if (!row) return { entry: null as PedBloodworkEntry | null };
  const dateStr = String(row.date).slice(0, 10);
  return { entry: normalizeEntry(dateStr, row.entry_json) };
}

export async function listPedBloodwork(userId: string, limit = 60) {
  const res = await query<{ date: string; entry_json: unknown }>(
    `SELECT date::text AS date, entry_json
     FROM ped_bloodwork_log
     WHERE user_id = $1
     ORDER BY date DESC
     LIMIT $2`,
    [userId, limit]
  );
  return {
    entries: res.rows.map((row) => {
      const dateStr = String(row.date).slice(0, 10);
      return normalizeEntry(dateStr, row.entry_json);
    }),
  };
}

export async function savePedBloodwork(
  userId: string,
  date: string,
  body: Record<string, unknown>
) {
  const entry = sanitizePedBloodworkPayload(date, body);
  await query(
    `INSERT INTO ped_bloodwork_log (user_id, date, entry_json, updated_at)
     VALUES ($1, $2::date, $3::jsonb, NOW())
     ON CONFLICT (user_id, date) DO UPDATE SET
       entry_json = EXCLUDED.entry_json,
       updated_at = NOW()`,
    [userId, date, JSON.stringify(entry)]
  );
  return getPedBloodworkForDate(userId, date);
}

export async function deletePedBloodwork(userId: string, date: string) {
  await query(
    `DELETE FROM ped_bloodwork_log WHERE user_id = $1 AND date = $2::date`,
    [userId, date]
  );
  return { ok: true };
}

export async function comparePedBloodwork(userId: string, dateA: string, dateB: string) {
  const [a, b] = await Promise.all([
    getPedBloodworkForDate(userId, dateA),
    getPedBloodworkForDate(userId, dateB),
  ]);
  if (!a.entry) jsonError(404, `No bloodwork found for ${dateA}.`);
  if (!b.entry) jsonError(404, `No bloodwork found for ${dateB}.`);
  const [earlier, later] =
    dateA <= dateB ? [a.entry, b.entry] : [b.entry, a.entry];
  return compareBloodworkEntries(earlier, later);
}

export async function planPedBloodwork(
  userId: string,
  plannedCompounds: PedCompoundDose[],
  baselineDate?: string | null
) {
  if (!plannedCompounds.length) {
    jsonError(400, "Add at least one planned compound.");
  }
  let baseline: PedBloodworkEntry | null = null;
  if (baselineDate) {
    const data = await getPedBloodworkForDate(userId, baselineDate);
    baseline = data.entry;
  } else {
    const list = await listPedBloodwork(userId, 1);
    baseline = list.entries[0] ?? null;
  }
  return buildPedPlanEstimate(baseline, plannedCompounds);
}

export function getPedCompoundCatalog() {
  return { compounds: [...PED_COMPOUND_BY_ID.values()] };
}

import { query } from "../db.js";
import { jsonError } from "../lib/http.js";
import { fetchMemberCoachingStatus } from "./coaching-access.js";

export interface BodyMeasurements {
  waistCm: number | null;
  chestCm: number | null;
  hipsCm: number | null;
  armsCm: number | null;
}

const MEASUREMENT_KEYS: (keyof BodyMeasurements)[] = [
  "waistCm",
  "chestCm",
  "hipsCm",
  "armsCm",
];

function nullableCm(raw: unknown, key: string): number | null {
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > 300) {
    jsonError(400, `Invalid ${key}.`);
  }
  return Math.round(n * 10) / 10;
}

export function sanitizeMeasurementsPayload(body: Record<string, unknown>): BodyMeasurements {
  return {
    waistCm: nullableCm(body.waistCm, "waistCm"),
    chestCm: nullableCm(body.chestCm, "chestCm"),
    hipsCm: nullableCm(body.hipsCm, "hipsCm"),
    armsCm: nullableCm(body.armsCm, "armsCm"),
  };
}

function normalizeMeasurements(json: unknown): BodyMeasurements {
  if (!json || typeof json !== "object" || Array.isArray(json)) {
    return { waistCm: null, chestCm: null, hipsCm: null, armsCm: null };
  }
  const row = json as Record<string, unknown>;
  const out: BodyMeasurements = {
    waistCm: null,
    chestCm: null,
    hipsCm: null,
    armsCm: null,
  };
  for (const key of MEASUREMENT_KEYS) {
    const value = row[key];
    if (value == null || value === "") continue;
    const n = Number(value);
    if (Number.isFinite(n) && n > 0 && n <= 300) {
      out[key] = Math.round(n * 10) / 10;
    }
  }
  return out;
}

export async function getBodyMeasurementsForDate(userId: string, date: string) {
  const res = await query<{ date: string; measurements_json: unknown }>(
    `SELECT date::text AS date, measurements_json
     FROM body_measurements_log
     WHERE user_id = $1 AND date = $2::date
     LIMIT 1`,
    [userId, date]
  );
  const row = res.rows[0];
  if (!row) return { entry: null as null | { date: string; measurements: BodyMeasurements } };
  return {
    entry: {
      date: String(row.date).slice(0, 10),
      measurements: normalizeMeasurements(row.measurements_json),
    },
  };
}

export async function listBodyMeasurements(userId: string, limit = 90) {
  const res = await query<{ date: string; measurements_json: unknown }>(
    `SELECT date::text AS date, measurements_json
     FROM body_measurements_log
     WHERE user_id = $1
     ORDER BY date DESC
     LIMIT $2`,
    [userId, limit]
  );
  return {
    entries: res.rows.map((row) => ({
      date: String(row.date).slice(0, 10),
      measurements: normalizeMeasurements(row.measurements_json),
    })),
  };
}

export async function saveBodyMeasurements(
  userId: string,
  date: string,
  body: Record<string, unknown>
) {
  const measurements = sanitizeMeasurementsPayload(body);
  const hasAny = MEASUREMENT_KEYS.some((key) => measurements[key] != null);
  if (!hasAny) {
    jsonError(400, "Enter at least one measurement.");
  }

  await query(
    `INSERT INTO body_measurements_log (user_id, date, measurements_json, updated_at)
     VALUES ($1, $2::date, $3::jsonb, NOW())
     ON CONFLICT (user_id, date) DO UPDATE SET
       measurements_json = EXCLUDED.measurements_json,
       updated_at = NOW()`,
    [userId, date, JSON.stringify(measurements)]
  );

  return getBodyMeasurementsForDate(userId, date);
}

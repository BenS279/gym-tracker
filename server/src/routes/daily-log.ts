import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { effectiveTodayIso } from "../lib/dates.js";
import { getDevDateHeader, jsonError, parseJsonBody } from "../lib/http.js";

const CUSTOM_KEY = /^custom_[a-z0-9]{6,16}$/;

interface DailyLogRow {
  date: string;
  weightKg: string | null;
  steps: number | null;
  cardioCalories: string | null;
  trainedToday: boolean | null;
  offplanMeal: string | null;
  dailyEnergy: number | null;
  notes: string | null;
  customFieldsJson: unknown;
  submittedAt: Date | null;
}

const SELECT_FIELDS = `date::text AS date, weight_kg AS "weightKg", steps,
  cardio_calories AS "cardioCalories", trained_today AS "trainedToday",
  offplan_meal AS "offplanMeal", daily_energy AS "dailyEnergy", notes,
  custom_fields_json AS "customFieldsJson", submitted_at AS "submittedAt"`;

function decodeCustomFields(json: unknown): Record<string, unknown> {
  if (!json || typeof json !== "object" || Array.isArray(json)) {
    return {};
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(json)) {
    if (CUSTOM_KEY.test(key)) {
      out[key] = value;
    }
  }
  return out;
}

function normalizeRow(row: DailyLogRow | undefined): Record<string, unknown> | null {
  if (!row) {
    return null;
  }
  const custom = decodeCustomFields(row.customFieldsJson);
  const base: Record<string, unknown> = {
    date: String(row.date).slice(0, 10),
    weightKg: row.weightKg != null ? Number(row.weightKg) : null,
    steps: row.steps,
    cardioCalories: row.cardioCalories != null ? Number(row.cardioCalories) : null,
    trainedToday: row.trainedToday,
    offplanMeal: (() => {
      if (row.offplanMeal == null) return null;
      const meal = String(row.offplanMeal).trim();
      if (meal === "" || meal === "0" || meal === "1") return null;
      return meal;
    })(),
    dailyEnergy: row.dailyEnergy,
    notes: row.notes,
    submittedAt: row.submittedAt
      ? new Date(row.submittedAt).toISOString().slice(0, 19).replace("T", " ")
      : null,
  };
  return { ...base, ...custom };
}

async function loadCustomFieldDefinitions(userId: string): Promise<Record<string, string>> {
  const res = await query<{ fields_json: unknown }>(
    "SELECT fields_json FROM check_in_form WHERE user_id = $1 LIMIT 1",
    [userId]
  );
  const decoded = res.rows[0]?.fields_json;
  if (!Array.isArray(decoded)) {
    return {};
  }
  const defs: Record<string, string> = {};
  for (const field of decoded) {
    if (!field || typeof field !== "object") continue;
    const key = String((field as { key?: string }).key ?? "").trim();
    if (!CUSTOM_KEY.test(key)) continue;
    let type = String((field as { type?: string }).type ?? "text").trim();
    if (!["number", "text", "textarea", "toggle"].includes(type)) {
      type = "text";
    }
    defs[key] = type;
  }
  return defs;
}

function sanitizeCustomFieldValue(value: unknown, type: string): unknown {
  if (value === null || value === "") {
    return null;
  }
  if (type === "toggle") {
    if (value === true || value === 1 || value === "1" || value === "yes") return true;
    if (value === false || value === 0 || value === "0" || value === "no") return false;
    jsonError(400, "Invalid toggle value.");
  }
  if (type === "number") {
    if (typeof value !== "number" && typeof value !== "string") {
      jsonError(400, "Invalid number value.");
    }
    const n = Number(value);
    if (!Number.isFinite(n)) {
      jsonError(400, "Invalid number value.");
    }
    return n;
  }
  if (type === "textarea") {
    const text = String(value).trim();
    return text === "" ? null : text.slice(0, 500);
  }
  const text = String(value).trim();
  return text === "" ? null : text.slice(0, 255);
}

async function sanitizeCustomFieldsPayload(
  userId: string,
  body: Record<string, unknown>
): Promise<Record<string, unknown>> {
  if (!Object.prototype.hasOwnProperty.call(body, "customFields")) {
    return {};
  }
  const raw = body.customFields;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const defs = await loadCustomFieldDefinitions(userId);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!defs[key]) continue;
    out[key] = sanitizeCustomFieldValue(value, defs[key]);
  }
  return out;
}

function nullableNumber(body: Record<string, unknown>, key: string): number | null {
  if (!Object.prototype.hasOwnProperty.call(body, key) || body[key] === null || body[key] === "") {
    return null;
  }
  if (typeof body[key] !== "number" && typeof body[key] !== "string") {
    jsonError(400, `Invalid ${key}.`);
  }
  const n = Number(body[key]);
  if (!Number.isFinite(n)) {
    jsonError(400, `Invalid ${key}.`);
  }
  return n;
}

function nullableTrained(body: Record<string, unknown>, key: string): boolean | null {
  if (!Object.prototype.hasOwnProperty.call(body, key) || body[key] === null) {
    return null;
  }
  if (body[key] === true) return true;
  if (body[key] === false) return false;
  jsonError(400, `Invalid ${key}.`);
}

function nullableEnergy(body: Record<string, unknown>): number | null {
  if (
    !Object.prototype.hasOwnProperty.call(body, "dailyEnergy") ||
    body.dailyEnergy === null ||
    body.dailyEnergy === ""
  ) {
    return null;
  }
  if (typeof body.dailyEnergy !== "number" && typeof body.dailyEnergy !== "string") {
    jsonError(400, "Invalid dailyEnergy.");
  }
  const n = Math.trunc(Number(body.dailyEnergy));
  if (n < 1 || n > 10) {
    jsonError(400, "dailyEnergy must be between 1 and 10.");
  }
  return n;
}

function nullableNotes(body: Record<string, unknown>): string | null {
  if (!Object.prototype.hasOwnProperty.call(body, "notes") || body.notes === null) {
    return null;
  }
  const notes = String(body.notes).trim();
  return notes === "" ? null : notes.slice(0, 500);
}

function nullableOffplanMeal(body: Record<string, unknown>): string | null {
  if (!Object.prototype.hasOwnProperty.call(body, "offplanMeal") || body.offplanMeal === null) {
    return null;
  }
  const meal = String(body.offplanMeal).trim();
  return meal === "" ? null : meal.slice(0, 255);
}

function parseDateParam(raw: string | undefined): string | null {
  if (raw == null) return null;
  const date = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    jsonError(400, "Invalid date format. Use YYYY-MM-DD.");
  }
  return date;
}

export const dailyLogRoutes = new Hono();

dailyLogRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  const date = parseDateParam(c.req.query("date"));

  try {
    if (date) {
      const res = await query<DailyLogRow>(
        `SELECT ${SELECT_FIELDS} FROM daily_log WHERE user_id = $1 AND date = $2::date LIMIT 1`,
        [userId, date]
      );
      return c.json({ entry: normalizeRow(res.rows[0]) });
    }

    const res = await query<DailyLogRow>(
      `SELECT ${SELECT_FIELDS} FROM daily_log WHERE user_id = $1 ORDER BY date ASC`,
      [userId]
    );
    return c.json({ entries: res.rows.map((row) => normalizeRow(row)!) });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

dailyLogRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  const date = parseDateParam(c.req.query("date"));
  if (!date) {
    return c.json({ error: "Missing date query parameter." }, 400);
  }

  const today = effectiveTodayIso(getDevDateHeader(c));
  if (date > today) {
    return c.json({ error: "You cannot check in for a future date." }, 400);
  }

  try {
    const body = await parseJsonBody(c);
    const weightKg = nullableNumber(body, "weightKg");
    const steps = nullableNumber(body, "steps");
    const cardioCalories = nullableNumber(body, "cardioCalories");
    const trainedToday = nullableTrained(body, "trainedToday");
    const offplanMeal = nullableOffplanMeal(body);
    const dailyEnergy = nullableEnergy(body);
    const notes = nullableNotes(body);
    const customFields = await sanitizeCustomFieldsPayload(userId, body);

    if (weightKg != null && weightKg <= 0) {
      return c.json({ error: "weightKg must be > 0." }, 400);
    }
    if (weightKg != null && (weightKg < 25 || weightKg > 400)) {
      return c.json({ error: "weightKg must be between 25 and 400 kg." }, 400);
    }
    if (steps != null && steps < 0) {
      return c.json({ error: "steps must be >= 0." }, 400);
    }
    if (cardioCalories != null && cardioCalories < 0) {
      return c.json({ error: "cardioCalories must be >= 0." }, 400);
    }

    await query(
      `INSERT INTO daily_log (
         user_id, date, weight_kg, steps, cardio_calories, trained_today,
         offplan_meal, daily_energy, notes, custom_fields_json, submitted_at, updated_at
       ) VALUES (
         $1, $2::date, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, NOW(), NOW()
       )
       ON CONFLICT (user_id, date) DO UPDATE SET
         weight_kg = EXCLUDED.weight_kg,
         steps = EXCLUDED.steps,
         cardio_calories = EXCLUDED.cardio_calories,
         trained_today = EXCLUDED.trained_today,
         offplan_meal = EXCLUDED.offplan_meal,
         daily_energy = EXCLUDED.daily_energy,
         notes = EXCLUDED.notes,
         custom_fields_json = EXCLUDED.custom_fields_json,
         submitted_at = NOW(),
         updated_at = NOW()`,
      [
        userId,
        date,
        weightKg,
        steps != null ? Math.trunc(steps) : null,
        cardioCalories,
        trainedToday,
        offplanMeal,
        dailyEnergy,
        notes,
        JSON.stringify(customFields),
      ]
    );

    const out = await query<DailyLogRow>(
      `SELECT ${SELECT_FIELDS} FROM daily_log WHERE user_id = $1 AND date = $2::date LIMIT 1`,
      [userId, date]
    );
    return c.json({ entry: normalizeRow(out.rows[0]) });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

dailyLogRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

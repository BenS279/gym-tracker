import { query } from "../db.js";
import { jsonError } from "../lib/http.js";

const CUSTOM_KEY = /^custom_[a-z0-9]{6,16}$/;

/** Core daily fields used by weekly progress — coaches cannot change type, label, or visibility. */
const LOCKED_DAILY_FIELD_KEYS = new Set([
  "weightKg",
  "steps",
  "cardioCalories",
  "trainedToday",
]);

export function defaultCheckInFields() {
  return [
    { key: "weightKg", type: "number", label: "Bodyweight (kg)", placeholder: "e.g. 83.4", enabled: true, order: 0 },
    { key: "steps", type: "number", label: "Steps", placeholder: "e.g. 9000", enabled: true, order: 1 },
    { key: "cardioCalories", type: "number", label: "Cardio completed (calories burned)", placeholder: "e.g. 250", enabled: true, order: 2 },
    { key: "trainedToday", type: "toggle", label: "Trained today?", placeholder: "", enabled: true, order: 3 },
    { key: "offplanMeal", type: "text", label: "Offplan meal", placeholder: "e.g. Pizza with friends", enabled: true, order: 4 },
    { key: "dailyEnergy", type: "scale", label: "Daily energy (1-10)", placeholder: "Tap a number below", enabled: true, order: 5 },
    { key: "notes", type: "textarea", label: "Notes", placeholder: "Optional notes for the day", enabled: true, order: 6 },
  ];
}

function allowedDailyFieldTypes() {
  return ["number", "text", "textarea", "toggle", "scale"];
}

function allowedWeeklyFieldTypes() {
  return ["number", "text", "textarea", "toggle", "scale", "photos"];
}

export function defaultWeeklyCheckInFields() {
  return [
    { key: "avgWeight", type: "number", label: "Average weight (kg)", placeholder: "e.g. 82.5", enabled: true, order: 0 },
    { key: "weeklyEnergy", type: "scale", label: "Weekly energy (1–10)", placeholder: "Tap a number below", enabled: true, order: 1 },
    { key: "wins", type: "textarea", label: "Wins this week", placeholder: "What went well?", enabled: true, order: 2 },
    { key: "challenges", type: "textarea", label: "Challenges", placeholder: "What was hard?", enabled: true, order: 3 },
    { key: "waist", type: "number", label: "Measurements — waist (cm)", placeholder: "e.g. 82", enabled: true, order: 4 },
    { key: "photosFront", type: "photos", label: "Progress photo — front", placeholder: "", enabled: true, order: 5 },
    { key: "photosSide", type: "photos", label: "Progress photo — side", placeholder: "", enabled: true, order: 6 },
    { key: "photosBack", type: "photos", label: "Progress photo — back", placeholder: "", enabled: true, order: 7 },
  ];
}

function sanitizeBuiltinField(
  def: Record<string, unknown>,
  saved: Record<string, unknown>,
  allowedTypes: string[],
  lockCoreDailyFields = false
) {
  const key = String(def.key);
  if (lockCoreDailyFields && LOCKED_DAILY_FIELD_KEYS.has(key)) {
    return {
      key,
      type: String(def.type),
      label: String(def.label).slice(0, 120),
      placeholder: String(def.placeholder ?? "").slice(0, 160),
      enabled: true,
      order: Math.trunc(Number(def.order)),
    };
  }

  const label = String(saved.label ?? def.label ?? "").trim() || String(def.label);
  const placeholder = Object.prototype.hasOwnProperty.call(saved, "placeholder")
    ? String(saved.placeholder ?? "").trim()
    : String(def.placeholder ?? "");
  const enabled = !Object.prototype.hasOwnProperty.call(saved, "enabled") || saved.enabled !== false;
  const order = saved.order != null && !Number.isNaN(Number(saved.order))
    ? Math.trunc(Number(saved.order))
    : Math.trunc(Number(def.order));
  let type = String(saved.type ?? def.type ?? "text").trim();
  if (!allowedTypes.includes(type)) {
    type = String(def.type);
  }

  return {
    key: def.key,
    type,
    label: label.slice(0, 120),
    placeholder: placeholder.slice(0, 160),
    enabled,
    order,
  };
}

function sanitizeCustomField(item: Record<string, unknown>, allowedTypes: string[]) {
  const key = String(item.key ?? "").trim();
  if (!CUSTOM_KEY.test(key)) {
    return null;
  }
  let type = String(item.type ?? "text").trim();
  if (!allowedTypes.includes(type)) {
    type = "text";
  }
  let label = String(item.label ?? "Custom field").trim();
  if (!label) label = "Custom field";
  const placeholder = Object.prototype.hasOwnProperty.call(item, "placeholder")
    ? String(item.placeholder ?? "").trim()
    : "";
  const enabled = !Object.prototype.hasOwnProperty.call(item, "enabled") || item.enabled !== false;
  const order = item.order != null && !Number.isNaN(Number(item.order))
    ? Math.trunc(Number(item.order))
    : 999;

  return {
    key,
    type,
    label: label.slice(0, 120),
    placeholder: placeholder.slice(0, 160),
    enabled,
    custom: true as const,
    order,
  };
}

function sanitizeFieldsBody(
  body: Record<string, unknown>,
  defaults: Array<Record<string, unknown>>,
  allowedTypes: string[],
  lockCoreDailyFields = false
) {
  if (!Array.isArray(body.fields)) {
    jsonError(400, "fields must be an array.");
  }

  const defaultsByKey = Object.fromEntries(defaults.map((f) => [f.key, f]));
  const out: Array<Record<string, unknown>> = [];
  let customCount = 0;

  for (const item of body.fields) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      jsonError(400, "Each field must be an object.");
    }
    const row = item as Record<string, unknown>;
    const key = String(row.key ?? "").trim();
    if (!key) continue;
    if (defaultsByKey[key]) {
      out.push(sanitizeBuiltinField(defaultsByKey[key], row, allowedTypes, lockCoreDailyFields));
      continue;
    }
    const custom = sanitizeCustomField(row, allowedTypes);
    if (custom) {
      customCount++;
      out.push(custom);
    }
  }

  if (customCount > 20) {
    jsonError(400, "Too many custom fields (max 20).");
  }

  if (lockCoreDailyFields) {
    for (const def of defaults) {
      const key = String(def.key);
      if (!LOCKED_DAILY_FIELD_KEYS.has(key)) continue;
      if (!out.some((field) => String(field.key) === key)) {
        out.push(sanitizeBuiltinField(def, def, allowedTypes, true));
      }
    }
  }

  out.sort((a, b) => Number(a.order) - Number(b.order));
  return out.map((field, index) => ({ ...field, order: index }));
}

export function sanitizeCheckInFields(body: Record<string, unknown>) {
  return sanitizeFieldsBody(body, defaultCheckInFields(), allowedDailyFieldTypes(), true);
}

export function sanitizeWeeklyCheckInFields(body: Record<string, unknown>) {
  return sanitizeFieldsBody(body, defaultWeeklyCheckInFields(), allowedWeeklyFieldTypes());
}

export async function getCheckInForm(userId: string) {
  const res = await query<{ fields_json: unknown }>(
    "SELECT fields_json FROM check_in_form WHERE user_id = $1 LIMIT 1",
    [userId]
  );
  const decoded = res.rows[0]?.fields_json;
  if (!Array.isArray(decoded) || decoded.length === 0) {
    return { fields: defaultCheckInFields() };
  }
  const fields = sanitizeCheckInFields({ fields: decoded });
  return { fields: fields.length > 0 ? fields : defaultCheckInFields() };
}

export async function saveCheckInForm(userId: string, body: Record<string, unknown>) {
  const fields = sanitizeCheckInFields(body);
  await query(
    `INSERT INTO check_in_form (user_id, fields_json, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       fields_json = EXCLUDED.fields_json,
       updated_at = NOW()`,
    [userId, JSON.stringify(fields)]
  );
  return { fields };
}

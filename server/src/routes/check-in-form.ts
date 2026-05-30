import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { jsonError, parseJsonBody } from "../lib/http.js";

const CUSTOM_KEY = /^custom_[a-z0-9]{6,16}$/;

function defaultFields() {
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

function allowedFieldTypes() {
  return ["number", "text", "textarea", "toggle", "scale"];
}

function sanitizeBuiltinField(def: Record<string, unknown>, saved: Record<string, unknown>) {
  const label = String(saved.label ?? def.label ?? "").trim() || String(def.label);
  const placeholder = Object.prototype.hasOwnProperty.call(saved, "placeholder")
    ? String(saved.placeholder ?? "").trim()
    : String(def.placeholder ?? "");
  const enabled = !Object.prototype.hasOwnProperty.call(saved, "enabled") || saved.enabled !== false;
  const order = saved.order != null && !Number.isNaN(Number(saved.order))
    ? Math.trunc(Number(saved.order))
    : Math.trunc(Number(def.order));
  let type = String(saved.type ?? def.type ?? "text").trim();
  if (!allowedFieldTypes().includes(type)) {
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

function sanitizeCustomField(item: Record<string, unknown>) {
  const key = String(item.key ?? "").trim();
  if (!CUSTOM_KEY.test(key)) {
    return null;
  }
  let type = String(item.type ?? "text").trim();
  if (!allowedFieldTypes().includes(type)) {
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

function sanitizeFields(body: Record<string, unknown>) {
  if (!Array.isArray(body.fields)) {
    jsonError(400, "fields must be an array.");
  }

  const defaultsByKey = Object.fromEntries(defaultFields().map((f) => [f.key, f]));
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
      out.push(sanitizeBuiltinField(defaultsByKey[key], row));
      continue;
    }
    const custom = sanitizeCustomField(row);
    if (custom) {
      customCount++;
      out.push(custom);
    }
  }

  if (customCount > 20) {
    jsonError(400, "Too many custom fields (max 20).");
  }

  out.sort((a, b) => Number(a.order) - Number(b.order));
  return out.map((field, index) => ({ ...field, order: index }));
}

export const checkInFormRoutes = new Hono();

checkInFormRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const res = await query<{ fields_json: unknown }>(
      "SELECT fields_json FROM check_in_form WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    const decoded = res.rows[0]?.fields_json;
    if (!Array.isArray(decoded)) {
      return c.json({ fields: defaultFields() });
    }
    return c.json({ fields: sanitizeFields({ fields: decoded }) });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

checkInFormRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const fields = sanitizeFields(body);
    await query(
      `INSERT INTO check_in_form (user_id, fields_json, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         fields_json = EXCLUDED.fields_json,
         updated_at = NOW()`,
      [userId, JSON.stringify(fields)]
    );
    return c.json({ fields });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

checkInFormRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

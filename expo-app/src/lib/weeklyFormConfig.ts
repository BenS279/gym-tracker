import { apiFetch } from "../api/client";
import type { FormField, FormValues } from "./dailyFormConfig";
import { enabledFields } from "./dailyFormConfig";

export type WeeklyFieldType = FormField["type"] | "photos";

export interface WeeklyFormField extends Omit<FormField, "type"> {
  type: WeeklyFieldType;
}

const DEFAULT_WEEKLY: WeeklyFormField[] = [
  { key: "avgWeight", type: "number", label: "Average weight (kg)", placeholder: "e.g. 82.5", enabled: true, showAvg: false, avgFormat: "none", order: 0 },
  { key: "weeklyEnergy", type: "scale", label: "Weekly energy (1–10)", placeholder: "Tap a number below", enabled: true, showAvg: false, avgFormat: "none", order: 1 },
  { key: "wins", type: "textarea", label: "Wins this week", placeholder: "What went well?", enabled: true, showAvg: false, avgFormat: "none", order: 2 },
  { key: "challenges", type: "textarea", label: "Challenges", placeholder: "What was hard?", enabled: true, showAvg: false, avgFormat: "none", order: 3 },
  { key: "waist", type: "number", label: "Measurements — waist (cm)", placeholder: "e.g. 82", enabled: true, showAvg: false, avgFormat: "none", order: 4 },
  { key: "photosFront", type: "photos", label: "Progress photo — front", enabled: true, showAvg: false, avgFormat: "none", order: 5 },
  { key: "photosSide", type: "photos", label: "Progress photo — side", enabled: true, showAvg: false, avgFormat: "none", order: 6 },
  { key: "photosBack", type: "photos", label: "Progress photo — back", enabled: true, showAvg: false, avgFormat: "none", order: 7 },
];

function normalizeWeeklyFields(raw: unknown): WeeklyFormField[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_WEEKLY.map((f, i) => ({ ...f, order: i }));
  }
  const known = new Map(DEFAULT_WEEKLY.map((f) => [f.key, f]));
  const out: WeeklyFormField[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const key = String(row.key ?? "");
    if (!key) continue;
    const def = known.get(key);
    const typeRaw = String(row.type ?? def?.type ?? "text");
    const type: WeeklyFieldType =
      typeRaw === "photos" ||
      typeRaw === "scale" ||
      typeRaw === "toggle" ||
      typeRaw === "number" ||
      typeRaw === "textarea" ||
      typeRaw === "text"
        ? (typeRaw as WeeklyFieldType)
        : "text";
    out.push({
      key,
      type,
      label: String(row.label ?? def?.label ?? key),
      placeholder: row.placeholder != null ? String(row.placeholder) : def?.placeholder,
      enabled: row.enabled !== false,
      showAvg: false,
      avgFormat: "none",
      order: Number.isFinite(Number(row.order)) ? Number(row.order) : out.length,
      custom: row.custom === true,
    });
  }
  return out.sort((a, b) => a.order - b.order).map((f, i) => ({ ...f, order: i }));
}

export async function loadWeeklyConfig(): Promise<{
  fields: WeeklyFormField[];
  weeklyCheckInDay: number;
}> {
  const data = await apiFetch<{ fields: unknown; weeklyCheckInDay?: number }>(
    "/weekly-check-in-form.php"
  );
  return {
    fields: normalizeWeeklyFields(data.fields),
    weeklyCheckInDay: Number.isFinite(Number(data.weeklyCheckInDay))
      ? Number(data.weeklyCheckInDay)
      : 1,
  };
}

export function emptyWeeklyValues(fields: WeeklyFormField[]): FormValues {
  const out: FormValues = {};
  for (const field of fields.filter((f) => f.enabled)) {
    out[field.key] = null;
  }
  return out;
}

export function writeWeeklyValues(
  entry: Record<string, unknown> | null | undefined,
  fields: WeeklyFormField[]
): FormValues {
  const out = emptyWeeklyValues(fields);
  if (!entry) return out;
  const photos =
    entry.photos && typeof entry.photos === "object"
      ? (entry.photos as Record<string, unknown>)
      : {};
  for (const field of fields.filter((f) => f.enabled)) {
    if (field.type === "photos") {
      const v = photos[field.key] ?? entry[field.key];
      out[field.key] = typeof v === "string" ? v : null;
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(entry, field.key)) {
      out[field.key] = entry[field.key] as FormValues[string];
    }
  }
  return out;
}

export function valuesToWeeklyPayload(
  values: FormValues,
  fields: WeeklyFormField[]
): Record<string, unknown> {
  const payload: Record<string, unknown> = { submit: true };
  const photos: Record<string, string | null> = {};
  for (const field of fields.filter((f) => f.enabled)) {
    const val = values[field.key];
    if (field.type === "photos") {
      photos[field.key] = typeof val === "string" && val ? val : null;
      continue;
    }
    payload[field.key] = val ?? null;
  }
  payload.photos = photos;
  return payload;
}

export function standardWeeklyFields(fields: WeeklyFormField[]): FormField[] {
  return fields.filter((f) => f.type !== "photos") as FormField[];
}

export function photoWeeklyFields(fields: WeeklyFormField[]): WeeklyFormField[] {
  return fields.filter((f) => f.enabled && f.type === "photos");
}

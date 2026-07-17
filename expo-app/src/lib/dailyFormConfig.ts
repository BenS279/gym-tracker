import { apiFetch } from "../api/client";
import {
  bodyweightDisplayToKg,
  bodyweightFieldLabel,
  bodyweightPlaceholder,
  bodyweightUnitLabel,
  kgToBodyweightDisplay,
  type BodyweightUnit,
} from "./units";

export type FieldType = "number" | "text" | "textarea" | "toggle" | "scale";

export interface FormField {
  key: string;
  type: FieldType;
  label: string;
  placeholder?: string;
  enabled: boolean;
  showAvg: boolean;
  avgFormat: string;
  inputMode?: string;
  min?: number;
  max?: number;
  step?: number;
  maxLength?: number;
  yesText?: string;
  noText?: string;
  order: number;
  custom?: boolean;
}

export type FormValues = Record<string, string | number | boolean | null>;

export interface DailyLogEntry extends FormValues {
  date?: string;
  submittedAt?: string | null;
}

export const DEFAULT_FIELDS: FormField[] = [
  {
    key: "weightKg",
    type: "number",
    label: "Bodyweight",
    placeholder: "e.g. 83.4",
    enabled: true,
    showAvg: true,
    avgFormat: "weight",
    inputMode: "decimal",
    min: 0,
    step: 0.1,
    order: 0,
  },
  {
    key: "steps",
    type: "number",
    label: "Steps",
    placeholder: "e.g. 9000",
    enabled: true,
    showAvg: true,
    avgFormat: "steps",
    inputMode: "numeric",
    min: 0,
    step: 1,
    order: 1,
  },
  {
    key: "cardioCalories",
    type: "number",
    label: "Cardio completed (calories burned)",
    placeholder: "e.g. 250",
    enabled: true,
    showAvg: true,
    avgFormat: "cardio",
    inputMode: "decimal",
    min: 0,
    step: 0.1,
    order: 2,
  },
  {
    key: "trainedToday",
    type: "toggle",
    label: "Trained today?",
    enabled: true,
    showAvg: false,
    avgFormat: "none",
    yesText: "Marked as a training day.",
    noText: "Marked as a rest day.",
    order: 3,
  },
  {
    key: "offplanMeal",
    type: "text",
    label: "Offplan meal",
    placeholder: "e.g. Pizza with friends",
    enabled: true,
    showAvg: false,
    avgFormat: "none",
    maxLength: 255,
    order: 4,
  },
  {
    key: "dailyEnergy",
    type: "scale",
    label: "Daily energy (1-10)",
    placeholder: "Tap a number below",
    enabled: true,
    showAvg: true,
    avgFormat: "energy",
    inputMode: "numeric",
    min: 1,
    max: 10,
    step: 1,
    order: 5,
  },
  {
    key: "notes",
    type: "textarea",
    label: "Notes",
    placeholder: "Optional notes for the day",
    enabled: true,
    showAvg: false,
    avgFormat: "none",
    maxLength: 500,
    order: 6,
  },
];

export const KNOWN_KEYS = new Set(DEFAULT_FIELDS.map((f) => f.key));
export const FIELD_INPUT_TYPES: FieldType[] = [
  "text",
  "textarea",
  "number",
  "toggle",
  "scale",
];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "Text",
  textarea: "Long text",
  number: "Number",
  toggle: "Yes / No",
  scale: "Scale (1–10)",
};

/** @deprecated use FIELD_INPUT_TYPES */
export const CUSTOM_FIELD_TYPES: FieldType[] = FIELD_INPUT_TYPES;
export const MAX_CUSTOM_FIELDS = 20;

export function isValidFieldType(type: unknown): type is FieldType {
  return typeof type === "string" && FIELD_INPUT_TYPES.includes(type as FieldType);
}

const BUILTIN_NUMBER_AVG: Record<string, string> = {
  weightKg: "weight",
  steps: "steps",
  cardioCalories: "cardio",
};

export function fieldMetaForType(
  type: FieldType,
  key?: string,
  defaults?: Partial<FormField>
): Partial<FormField> {
  switch (type) {
    case "number": {
      const avgFormat = key && BUILTIN_NUMBER_AVG[key] ? BUILTIN_NUMBER_AVG[key] : "number";
      const decimal = key === "weightKg" || key === "cardioCalories";
      return {
        showAvg: true,
        avgFormat,
        inputMode: decimal ? "decimal" : "numeric",
        min: 0,
        max: undefined,
        step: key === "steps" ? 1 : 0.1,
        maxLength: undefined,
        yesText: undefined,
        noText: undefined,
      };
    }
    case "scale":
      return {
        showAvg: true,
        avgFormat: key === "dailyEnergy" ? "energy" : "number",
        inputMode: "numeric",
        min: 1,
        max: 10,
        step: 1,
        maxLength: undefined,
        yesText: undefined,
        noText: undefined,
      };
    case "text":
      return {
        showAvg: false,
        avgFormat: "none",
        maxLength: 255,
        min: undefined,
        max: undefined,
        step: undefined,
        inputMode: undefined,
        yesText: undefined,
        noText: undefined,
      };
    case "textarea":
      return {
        showAvg: false,
        avgFormat: "none",
        maxLength: 500,
        min: undefined,
        max: undefined,
        step: undefined,
        inputMode: undefined,
        yesText: undefined,
        noText: undefined,
      };
    case "toggle":
      return {
        showAvg: false,
        avgFormat: "none",
        maxLength: undefined,
        min: undefined,
        max: undefined,
        step: undefined,
        inputMode: undefined,
        yesText: defaults?.yesText || "Yes",
        noText: defaults?.noText || "No",
      };
    default:
      return {};
  }
}

function customFieldMeta(type: FieldType) {
  return fieldMetaForType(type);
}

export function isCustomKey(key: string): boolean {
  return /^custom_[a-z0-9]{6,16}$/.test(key);
}

export function isCustomField(field: FormField | null | undefined): boolean {
  return field != null && (field.custom === true || isCustomKey(field.key));
}

function generateCustomKey(existingKeys: Set<string>): string {
  let key = "";
  do {
    key = "custom_" + Math.random().toString(36).slice(2, 10);
  } while (existingKeys.has(key));
  return key;
}

export function createCustomField(
  overrides: Partial<FormField> | null | undefined,
  existingKeys?: Set<string>
): FormField {
  const type = CUSTOM_FIELD_TYPES.includes(overrides?.type as FieldType)
    ? (overrides!.type as FieldType)
    : "text";
  const meta = customFieldMeta(type);
  return {
    key: generateCustomKey(existingKeys ?? new Set()),
    type,
    label: String(overrides?.label || "New field").trim() || "New field",
    placeholder: String(overrides?.placeholder || ""),
    enabled: overrides?.enabled !== false,
    custom: true,
    order: Number.isFinite(Number(overrides?.order)) ? Number(overrides!.order) : 999,
    showAvg: meta.showAvg,
    avgFormat: meta.avgFormat,
    inputMode: (meta as { inputMode?: string }).inputMode,
    min: (meta as { min?: number }).min,
    max: (meta as { max?: number }).max,
    step: (meta as { step?: number }).step,
    maxLength: (meta as { maxLength?: number }).maxLength,
    yesText: (meta as { yesText?: string }).yesText,
    noText: (meta as { noText?: string }).noText,
  };
}

function normalizeCustomField(saved: Partial<FormField>): FormField | null {
  const key = String(saved.key || "");
  if (!isCustomKey(key)) return null;

  const type = CUSTOM_FIELD_TYPES.includes(saved.type as FieldType)
    ? (saved.type as FieldType)
    : "text";
  const meta = customFieldMeta(type);
  const label = String(saved.label != null ? saved.label : "Custom field").trim();

  return {
    key,
    type,
    label: label || "Custom field",
    placeholder: saved.placeholder != null ? String(saved.placeholder) : "",
    enabled: saved.enabled !== false,
    custom: true,
    showAvg: meta.showAvg,
    avgFormat: meta.avgFormat,
    inputMode: (meta as { inputMode?: string }).inputMode,
    min: (meta as { min?: number }).min,
    max: (meta as { max?: number }).max,
    step: (meta as { step?: number }).step,
    maxLength: (meta as { maxLength?: number }).maxLength,
    yesText: (meta as { yesText?: string }).yesText,
    noText: (meta as { noText?: string }).noText,
    order: Number.isFinite(Number(saved.order)) ? Number(saved.order) : 999,
  };
}

function normalizeBuiltinField(def: FormField, saved: Partial<FormField>): FormField {
  const type = isValidFieldType(saved.type) ? saved.type : def.type;
  const meta = fieldMetaForType(type, def.key, def);
  const label = String(saved.label != null ? saved.label : def.label).trim();
  return {
    key: def.key,
    type,
    label: label || def.label,
    placeholder: saved.placeholder != null ? String(saved.placeholder) : def.placeholder || "",
    enabled: saved.enabled !== false,
    showAvg: meta.showAvg ?? false,
    avgFormat: meta.avgFormat ?? "none",
    inputMode: meta.inputMode,
    min: meta.min,
    max: meta.max,
    step: meta.step,
    maxLength: meta.maxLength,
    yesText: meta.yesText ?? def.yesText,
    noText: meta.noText ?? def.noText,
    order: Number.isFinite(Number(saved.order)) ? Number(saved.order) : def.order,
  };
}

export function getDefaultFields(): FormField[] {
  return DEFAULT_FIELDS.map((def, index) => ({ ...def, order: index }));
}

export function normalizeFields(raw: unknown): FormField[] {
  if (!Array.isArray(raw)) {
    return getDefaultFields();
  }
  if (raw.length === 0) {
    return [];
  }

  const out: FormField[] = [];
  raw.forEach((item) => {
    if (!item || !item.key) return;
    if (KNOWN_KEYS.has(item.key)) {
      const def = DEFAULT_FIELDS.find((f) => f.key === item.key);
      if (def) out.push(normalizeBuiltinField(def, item));
      return;
    }
    const custom = normalizeCustomField(item);
    if (custom) out.push(custom);
  });

  return out
    .sort((a, b) => a.order - b.order)
    .map((field, index) => ({ ...field, order: index }));
}

export function enabledFields(fields: FormField[]): FormField[] {
  return fields.filter((f) => f.enabled);
}

export async function loadConfig(): Promise<FormField[]> {
  const data = await apiFetch<{ fields: unknown }>("/check-in-form.php", { method: "GET" });
  return normalizeFields(data.fields);
}

export function readFormValues(
  values: FormValues,
  fields: FormField[]
): FormValues {
  const out: FormValues = {};
  enabledFields(fields).forEach((field) => {
    out[field.key] = values[field.key] ?? null;
  });
  return out;
}

export function applyBodyweightFieldLabels(
  fields: FormField[],
  unit: BodyweightUnit
): FormField[] {
  return fields.map((field) =>
    field.key === "weightKg"
      ? {
          ...field,
          label: bodyweightFieldLabel(unit),
          placeholder: bodyweightPlaceholder(unit),
        }
      : field
  );
}

export function writeFormValues(
  entry: DailyLogEntry | null | undefined,
  fields: FormField[],
  options?: { bodyweightUnit?: BodyweightUnit }
): FormValues {
  const values: FormValues = {};
  enabledFields(fields).forEach((field) => {
    const val = entry ? entry[field.key] : null;
    if (field.type === "toggle") {
      values[field.key] = val === true ? true : val === false ? false : null;
      return;
    }
    if (field.type === "number" || field.type === "scale") {
      if (field.key === "weightKg" && val != null && val !== "" && options?.bodyweightUnit) {
        values[field.key] = kgToBodyweightDisplay(Number(val), options.bodyweightUnit);
        return;
      }
      values[field.key] = val != null && val !== "" ? Number(val) : null;
      return;
    }
    values[field.key] = val != null && val !== "" ? String(val) : null;
  });
  return values;
}

export function emptyFormValues(fields: FormField[]): FormValues {
  return writeFormValues(null, fields);
}

/** Parse a form number field (handles in-progress strings like "83."). */
export function coerceFormNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const text = String(value).trim();
  if (!text || text === ".") return null;
  const normalized = text.endsWith(".") ? text.slice(0, -1) : text;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function validateFormValues(values: FormValues, fields: FormField[]): FormValues {
  enabledFields(fields).forEach((field) => {
    const val = values[field.key];
    if (val == null || val === "") return;

    if (field.type === "scale") {
      if (!Number.isFinite(Number(val)) || Number(val) < 1 || Number(val) > 10) {
        throw new Error(`${field.label} must be between 1 and 10.`);
      }
      return;
    }

    if (field.type === "number") {
      const num = coerceFormNumber(val);
      if (field.key === "weightKg") {
        if (num == null || num <= 0) {
          throw new Error("Bodyweight must be greater than 0.");
        }
        return;
      }
      if (num == null) {
        throw new Error(`${field.label} must be a number.`);
      }
      if (field.min != null && num < field.min) {
        throw new Error(`${field.label} must be >= ${field.min}.`);
      }
      if (field.max != null && num > field.max) {
        throw new Error(`${field.label} must be <= ${field.max}.`);
      }
    }
  });
  return values;
}

const CUSTOM_FIELD_KEY = /^custom_[a-z0-9]{6,16}$/;

export const CARDIO_STEPS_LOG_KEYS = ["steps", "cardioCalories"] as const;

export function filterCardioStepsFields(fields: FormField[]): FormField[] {
  const keys = new Set<string>(CARDIO_STEPS_LOG_KEYS);
  return enabledFields(fields).filter((field) => keys.has(field.key));
}

export function mergeDailyLogPayload(
  existing: Record<string, unknown> | null | undefined,
  updates: FormValues,
  fields: FormField[]
): Record<string, unknown> {
  const entry = existing ?? {};
  const customFields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(entry)) {
    if (CUSTOM_FIELD_KEY.test(key)) {
      customFields[key] = value;
    }
  }

  const logFields = filterCardioStepsFields(fields);
  const payload: Record<string, unknown> = {
    weightKg: entry.weightKg ?? null,
    steps: entry.steps ?? null,
    cardioCalories: entry.cardioCalories ?? null,
    trainedToday: entry.trainedToday ?? null,
    offplanMeal: entry.offplanMeal ?? null,
    dailyEnergy: entry.dailyEnergy ?? null,
    notes: entry.notes ?? null,
  };

  logFields.forEach((field) => {
    payload[field.key] = coerceFormNumber(updates[field.key]);
  });

  if (Object.keys(customFields).length > 0) {
    payload.customFields = customFields;
  }

  return payload;
}

export function valuesToPayload(
  values: FormValues,
  fields: FormField[],
  options?: { bodyweightUnit?: BodyweightUnit }
) {
  let weightKg = coerceFormNumber(values.weightKg);
  if (weightKg != null && options?.bodyweightUnit) {
    weightKg = bodyweightDisplayToKg(weightKg, options.bodyweightUnit);
  }

  const payload: Record<string, unknown> = {
    weightKg: weightKg ?? null,
    steps: coerceFormNumber(values.steps),
    cardioCalories: coerceFormNumber(values.cardioCalories),
    trainedToday: values.trainedToday ?? null,
    offplanMeal: values.offplanMeal ?? null,
    dailyEnergy: values.dailyEnergy ?? null,
    notes: values.notes ?? null,
  };

  const customFields: Record<string, unknown> = {};
  enabledFields(fields)
    .filter(isCustomField)
    .forEach((field) => {
      customFields[field.key] = values[field.key] ?? null;
    });

  if (Object.keys(customFields).length > 0) {
    payload.customFields = customFields;
  }

  return payload;
}

function formatBodyweightCell(val: number, unit: BodyweightUnit): string {
  if (Number.isNaN(val)) return "";
  const display = kgToBodyweightDisplay(val, unit);
  return display == null ? "" : String(display);
}

function formatBodyweightAvg(vals: number[], unit: BodyweightUnit): string {
  if (vals.length === 0) return "";
  const avgKg = vals.reduce((s, v) => s + v, 0) / vals.length;
  const display = kgToBodyweightDisplay(avgKg, unit);
  if (display == null) return "";
  return display.toFixed(1);
}

function formatSteps(val: number): string {
  if (Number.isNaN(val)) return "";
  const n = Math.round(Number(val));
  if (n >= 1000 && n % 1000 === 0) return `${n / 1000}k`;
  return String(n);
}

function formatStepsAvg(vals: number[]): string {
  if (vals.length === 0) return "";
  const avg = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
  if (avg >= 10000) return `${(avg / 1000).toFixed(1)}k`;
  if (avg >= 1000) return `${Math.round(avg / 100) / 10}k`;
  return String(avg);
}

function formatCardio(val: number): string {
  if (Number.isNaN(val)) return "";
  return String(Math.round(Number(val)));
}

function formatCardioAvg(vals: number[]): string {
  if (vals.length === 0) return "";
  return String(Math.round(vals.reduce((s, v) => s + v, 0) / vals.length));
}

function formatEnergy(val: number): string {
  if (Number.isNaN(val)) return "";
  return String(Math.round(Number(val)));
}

function formatEnergyAvg(vals: number[]): string {
  if (vals.length === 0) return "";
  return (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2);
}

function formatNumber(val: number): string {
  if (Number.isNaN(val)) return "";
  const n = Number(val);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function formatNumberAvg(vals: number[]): string {
  if (vals.length === 0) return "";
  const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
  return Number.isInteger(avg) ? String(avg) : avg.toFixed(1);
}

function formatToggle(val: unknown): string {
  if (val === true) return "Yes";
  if (val === false) return "No";
  return "";
}

export function formatCell(
  field: FormField,
  val: unknown,
  bodyweightUnit: BodyweightUnit = "kg"
): string {
  if (val == null || val === "") return "";
  switch (field.avgFormat) {
    case "weight":
      return formatBodyweightCell(Number(val), bodyweightUnit);
    case "steps":
      return formatSteps(Number(val));
    case "cardio":
      return formatCardio(Number(val));
    case "energy":
      return formatEnergy(Number(val));
    case "number":
      return formatNumber(Number(val));
    default:
      if (field.type === "toggle") return formatToggle(val);
      if (field.type === "scale") return formatEnergy(Number(val));
      return String(val);
  }
}

export function formatAvg(
  field: FormField,
  entries: (DailyLogEntry | null)[],
  bodyweightUnit: BodyweightUnit = "kg"
): string {
  if (!field.showAvg || field.avgFormat === "none") return "";
  const vals = entries
    .map((e) => (e && e[field.key] != null ? Number(e[field.key]) : null))
    .filter((v): v is number => v != null && !Number.isNaN(v));
  switch (field.avgFormat) {
    case "weight":
      return formatBodyweightAvg(vals, bodyweightUnit);
    case "steps":
      return formatStepsAvg(vals);
    case "cardio":
      return formatCardioAvg(vals);
    case "energy":
      return formatEnergyAvg(vals);
    case "number":
      return formatNumberAvg(vals);
    default:
      return "";
  }
}

export function isNotesLikeCell(field: FormField): boolean {
  return field.type === "textarea" || field.type === "text" || field.type === "toggle";
}

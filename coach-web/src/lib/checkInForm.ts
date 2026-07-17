export type FieldType = "number" | "text" | "textarea" | "toggle" | "scale" | "photos";

export interface FormField {
  key: string;
  type: FieldType;
  label: string;
  placeholder?: string;
  enabled: boolean;
  order: number;
  custom?: boolean;
}

export const DAILY_FIELD_INPUT_TYPES: FieldType[] = [
  "text",
  "textarea",
  "number",
  "toggle",
  "scale",
];

export const WEEKLY_FIELD_INPUT_TYPES: FieldType[] = [
  ...DAILY_FIELD_INPUT_TYPES,
  "photos",
];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "Text",
  textarea: "Long text",
  number: "Number",
  toggle: "Yes / No",
  scale: "Scale (1–10)",
  photos: "Photo upload",
};

export const MAX_CUSTOM_FIELDS = 20;

const DEFAULT_FIELDS: FormField[] = [
  { key: "weightKg", type: "number", label: "Bodyweight (kg)", placeholder: "e.g. 83.4", enabled: true, order: 0 },
  { key: "steps", type: "number", label: "Steps", placeholder: "e.g. 9000", enabled: true, order: 1 },
  {
    key: "cardioCalories",
    type: "number",
    label: "Cardio completed (calories burned)",
    placeholder: "e.g. 250",
    enabled: true,
    order: 2,
  },
  { key: "trainedToday", type: "toggle", label: "Trained today?", enabled: true, order: 3 },
  {
    key: "offplanMeal",
    type: "text",
    label: "Offplan meal",
    placeholder: "e.g. Pizza with friends",
    enabled: true,
    order: 4,
  },
  {
    key: "dailyEnergy",
    type: "scale",
    label: "Daily energy (1-10)",
    placeholder: "Tap a number below",
    enabled: true,
    order: 5,
  },
  {
    key: "notes",
    type: "textarea",
    label: "Notes",
    placeholder: "Optional notes for the day",
    enabled: true,
    order: 6,
  },
];

const KNOWN_KEYS = new Set(DEFAULT_FIELDS.map((f) => f.key));

/** Core daily fields tied to weekly progress, habits, and roadmap — not editable by coaches. */
export const LOCKED_DAILY_FIELD_KEYS = new Set([
  "weightKg",
  "steps",
  "cardioCalories",
  "trainedToday",
]);

export function isLockedDailyField(field: FormField | string): boolean {
  const key = typeof field === "string" ? field : field.key;
  return LOCKED_DAILY_FIELD_KEYS.has(key);
}

export function isValidFieldType(type: unknown, weekly = false): type is FieldType {
  const allowed = weekly ? WEEKLY_FIELD_INPUT_TYPES : DAILY_FIELD_INPUT_TYPES;
  return typeof type === "string" && allowed.includes(type as FieldType);
}

export function getDefaultWeeklyFields(): FormField[] {
  return [
    { key: "avgWeight", type: "number", label: "Average weight (kg)", placeholder: "e.g. 82.5", enabled: true, order: 0 },
    { key: "weeklyEnergy", type: "scale", label: "Weekly energy (1–10)", placeholder: "Tap a number below", enabled: true, order: 1 },
    { key: "wins", type: "textarea", label: "Wins this week", placeholder: "What went well?", enabled: true, order: 2 },
    { key: "challenges", type: "textarea", label: "Challenges", placeholder: "What was hard?", enabled: true, order: 3 },
    { key: "waist", type: "number", label: "Measurements — waist (cm)", placeholder: "e.g. 82", enabled: true, order: 4 },
    { key: "photosFront", type: "photos", label: "Progress photo — front", enabled: true, order: 5 },
    { key: "photosSide", type: "photos", label: "Progress photo — side", enabled: true, order: 6 },
    { key: "photosBack", type: "photos", label: "Progress photo — back", enabled: true, order: 7 },
  ];
}

export function isCustomKey(key: string): boolean {
  return /^custom_[a-z0-9]{6,16}$/.test(key);
}

export function isCustomField(field: FormField): boolean {
  return field.custom === true || isCustomKey(field.key);
}

function generateCustomKey(existingKeys: Set<string>): string {
  let key = "";
  do {
    key = "custom_" + Math.random().toString(36).slice(2, 10);
  } while (existingKeys.has(key));
  return key;
}

export function getDefaultFields(): FormField[] {
  return DEFAULT_FIELDS.map((def, index) => ({ ...def, order: index }));
}

function normalizeBuiltinField(
  def: FormField,
  saved: Partial<FormField>,
  weekly: boolean
): FormField {
  if (!weekly && isLockedDailyField(def.key)) {
    return { ...def, enabled: true, order: def.order };
  }
  const type = isValidFieldType(saved.type, weekly) ? saved.type : def.type;
  const label = String(saved.label ?? def.label).trim();
  return {
    key: def.key,
    type,
    label: label || def.label,
    placeholder: saved.placeholder != null ? String(saved.placeholder) : def.placeholder || "",
    enabled: saved.enabled !== false,
    order: Number.isFinite(Number(saved.order)) ? Number(saved.order) : def.order,
  };
}

function normalizeCustomField(saved: Partial<FormField>, weekly: boolean): FormField | null {
  const key = String(saved.key || "");
  if (!isCustomKey(key)) return null;
  const type = isValidFieldType(saved.type, weekly) ? saved.type : "text";
  const label = String(saved.label ?? "Custom field").trim();
  return {
    key,
    type,
    label: label || "Custom field",
    placeholder: saved.placeholder != null ? String(saved.placeholder) : "",
    enabled: saved.enabled !== false,
    custom: true,
    order: Number.isFinite(Number(saved.order)) ? Number(saved.order) : 999,
  };
}

export function normalizeFields(raw: unknown, weekly = false): FormField[] {
  if (!Array.isArray(raw)) return weekly ? getDefaultWeeklyFields() : getDefaultFields();
  const out: FormField[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || !("key" in item)) continue;
    const row = item as Partial<FormField>;
    const known = weekly
      ? new Set(getDefaultWeeklyFields().map((f) => f.key))
      : KNOWN_KEYS;
    const defaults = weekly ? getDefaultWeeklyFields() : DEFAULT_FIELDS;
    if (known.has(String(row.key))) {
      const def = defaults.find((f) => f.key === row.key);
      if (def) out.push(normalizeBuiltinField(def, row, weekly));
      continue;
    }
    const custom = normalizeCustomField(row, weekly);
    if (custom) out.push(custom);
  }
  if (out.length === 0) {
    return weekly ? getDefaultWeeklyFields() : getDefaultFields();
  }
  return out.sort((a, b) => a.order - b.order).map((field, index) => ({ ...field, order: index }));
}

export function createCustomField(
  overrides: Partial<FormField> | null | undefined,
  existingKeys?: Set<string>
): FormField {
  const type = isValidFieldType(overrides?.type) ? overrides.type : "text";
  return {
    key: generateCustomKey(existingKeys ?? new Set()),
    type,
    label: String(overrides?.label || "New field").trim() || "New field",
    placeholder: String(overrides?.placeholder || ""),
    enabled: overrides?.enabled !== false,
    custom: true,
    order: Number.isFinite(Number(overrides?.order)) ? Number(overrides!.order) : 999,
  };
}

export function fieldsToPayload(fields: FormField[]): Record<string, unknown>[] {
  return fields.map((field) => {
    const item: Record<string, unknown> = {
      key: field.key,
      type: field.type,
      label: String(field.label || "").trim(),
      placeholder: String(field.placeholder || ""),
      enabled: field.enabled !== false,
      order: field.order,
    };
    if (isCustomField(field)) item.custom = true;
    return item;
  });
}

export function fieldShowsPlaceholder(type: FieldType): boolean {
  return type === "text" || type === "textarea" || type === "number";
}

/** 0 = Sunday … 6 = Saturday */
export const DEFAULT_WEEKLY_CHECK_IN_DAY = 1;

export const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export function enabledFields(fields: FormField[]): FormField[] {
  return fields.filter((f) => f.enabled);
}

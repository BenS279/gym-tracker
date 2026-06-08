export type FieldType = "number" | "text" | "textarea" | "toggle" | "scale";

export interface FormField {
  key: string;
  type: FieldType;
  label: string;
  placeholder?: string;
  enabled: boolean;
  order: number;
  custom?: boolean;
}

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

export function isValidFieldType(type: unknown): type is FieldType {
  return typeof type === "string" && FIELD_INPUT_TYPES.includes(type as FieldType);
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

function normalizeBuiltinField(def: FormField, saved: Partial<FormField>): FormField {
  const type = isValidFieldType(saved.type) ? saved.type : def.type;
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

function normalizeCustomField(saved: Partial<FormField>): FormField | null {
  const key = String(saved.key || "");
  if (!isCustomKey(key)) return null;
  const type = isValidFieldType(saved.type) ? saved.type : "text";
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

export function normalizeFields(raw: unknown): FormField[] {
  if (!Array.isArray(raw)) return getDefaultFields();
  const out: FormField[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || !("key" in item)) continue;
    const row = item as Partial<FormField>;
    if (KNOWN_KEYS.has(String(row.key))) {
      const def = DEFAULT_FIELDS.find((f) => f.key === row.key);
      if (def) out.push(normalizeBuiltinField(def, row));
      continue;
    }
    const custom = normalizeCustomField(row);
    if (custom) out.push(custom);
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

export function enabledFields(fields: FormField[]): FormField[] {
  return fields.filter((f) => f.enabled);
}

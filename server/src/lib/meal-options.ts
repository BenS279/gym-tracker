export const MAX_MEAL_ALTERNATIVES = 8;

export interface MealRow {
  ingredientId: number;
  weightGrams: number;
}

export interface MealAlternative {
  name: string;
  rows: MealRow[];
}

export interface MealWithAlternatives {
  name: string;
  rows: MealRow[];
  alternatives?: MealAlternative[];
  alternative?: MealAlternative | null;
  activeOption?: "primary" | "alternative";
  activeAlternativeIndex?: number | null;
}

function validNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function normalizeMealRows(rowsRaw: unknown): MealRow[] {
  if (!Array.isArray(rowsRaw)) return [];
  const out: MealRow[] = [];
  for (const r of rowsRaw) {
    if (!r || typeof r !== "object" || Array.isArray(r)) continue;
    const mealRow = r as Record<string, unknown>;
    const ingredientId = Math.trunc(Number(mealRow.ingredientId ?? 0));
    const weightGrams = validNumber(mealRow.weightGrams ?? 0);
    if (ingredientId <= 0 || weightGrams <= 0) continue;
    out.push({ ingredientId, weightGrams });
  }
  return out;
}

function sanitizeAlternative(raw: Record<string, unknown>, fallbackName: string): MealAlternative | null {
  let altName = raw.name != null ? String(raw.name).trim() : "";
  if (!altName) altName = fallbackName;
  if (altName.length > 80) altName = altName.slice(0, 80);
  const rows = normalizeMealRows(raw.rows);
  if (rows.length === 0) return null;
  return { name: altName, rows };
}

export function getMealAlternatives(meal: MealWithAlternatives): MealAlternative[] {
  const fromArray = Array.isArray(meal.alternatives)
    ? meal.alternatives.filter((alt) => alt && typeof alt === "object")
    : [];
  if (fromArray.length > 0) return fromArray.slice(0, MAX_MEAL_ALTERNATIVES);
  if (meal.alternative) return [meal.alternative];
  return [];
}

export function resolveActiveAlternativeIndex(meal: MealWithAlternatives): number | null {
  const alts = getMealAlternatives(meal);
  if (alts.length === 0) return null;

  const rawIdx = meal.activeAlternativeIndex;
  if (rawIdx != null && Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < alts.length) {
    return rawIdx;
  }

  if (meal.activeOption === "alternative") {
    return 0;
  }

  return null;
}

export function activeMealRows(meal: MealWithAlternatives): MealRow[] {
  const idx = resolveActiveAlternativeIndex(meal);
  if (idx == null) return meal.rows ?? [];
  return getMealAlternatives(meal)[idx]?.rows ?? meal.rows ?? [];
}

export function mealHasAnyIngredientRows(meal: MealWithAlternatives): boolean {
  if ((meal.rows?.length ?? 0) > 0) return true;
  return getMealAlternatives(meal).some((alt) => (alt.rows?.length ?? 0) > 0);
}

export function parseMealAlternativesFromRaw(
  row: Record<string, unknown>,
  primaryName: string
): {
  alternatives: MealAlternative[];
  alternative: MealAlternative | null;
  activeAlternativeIndex: number | null;
  activeOption: "primary" | "alternative";
} {
  const alternatives: MealAlternative[] = [];

  if (Array.isArray(row.alternatives)) {
    for (const item of row.alternatives) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const alt = sanitizeAlternative(item as Record<string, unknown>, `${primaryName} (alt)`);
      if (alt) alternatives.push(alt);
      if (alternatives.length >= MAX_MEAL_ALTERNATIVES) break;
    }
  }

  const altRaw = row.alternative;
  if (
    alternatives.length === 0 &&
    altRaw != null &&
    typeof altRaw === "object" &&
    !Array.isArray(altRaw)
  ) {
    const alt = sanitizeAlternative(altRaw as Record<string, unknown>, `${primaryName} (alt)`);
    if (alt) alternatives.push(alt);
  }

  let activeAlternativeIndex: number | null = null;
  const rawIdx = row.activeAlternativeIndex;
  if (rawIdx != null && Number.isInteger(Number(rawIdx))) {
    const idx = Number(rawIdx);
    if (idx >= 0 && idx < alternatives.length) activeAlternativeIndex = idx;
  } else if (row.activeOption === "alternative" && alternatives.length > 0) {
    activeAlternativeIndex = 0;
  }

  return {
    alternatives,
    alternative: alternatives[0] ?? null,
    activeAlternativeIndex,
    activeOption: activeAlternativeIndex == null ? "primary" : "alternative",
  };
}

export function serializeMealAlternatives(meal: MealWithAlternatives): {
  alternatives: MealAlternative[];
  alternative: MealAlternative | null;
  activeAlternativeIndex: number | null;
  activeOption: "primary" | "alternative";
} {
  const alternatives = getMealAlternatives(meal);
  const activeAlternativeIndex = resolveActiveAlternativeIndex(meal);
  return {
    alternatives,
    alternative: alternatives[0] ?? null,
    activeAlternativeIndex,
    activeOption: activeAlternativeIndex == null ? "primary" : "alternative",
  };
}

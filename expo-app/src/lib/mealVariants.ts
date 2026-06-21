import type { MealRow } from "./ingredientServings";

export const MAX_MEAL_ALTERNATIVES = 8;

export interface MealAlternative {
  name: string;
  rows: MealRow[];
}

/** Primary, or a 0-based index into the meal's alternatives array. */
export type MealOptionKey = "primary" | number;

export interface MealWithOptions {
  name: string;
  rows: MealRow[];
  alternatives?: MealAlternative[];
  /** Legacy first alternative (mirrored on save). */
  alternative?: MealAlternative | null;
  activeOption?: "primary" | "alternative";
  activeAlternativeIndex?: number | null;
}

export function filterValidRows(rows: MealRow[]): MealRow[] {
  return rows.filter((row) => row.ingredientId > 0 && row.weightGrams > 0);
}

export function getMealAlternatives(meal: MealWithOptions): MealAlternative[] {
  const fromArray = Array.isArray(meal.alternatives)
    ? meal.alternatives.filter((alt) => alt && typeof alt === "object")
    : [];
  if (fromArray.length > 0) return fromArray.slice(0, MAX_MEAL_ALTERNATIVES);
  if (meal.alternative) return [meal.alternative];
  return [];
}

export function resolveActiveAlternativeIndex(meal: MealWithOptions): number | null {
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

export function resolveActiveOption(meal: MealWithOptions): MealOptionKey {
  const idx = resolveActiveAlternativeIndex(meal);
  return idx == null ? "primary" : idx;
}

export function mealOptionView(
  meal: MealWithOptions,
  option?: MealOptionKey
): { name: string; rows: MealRow[] } {
  const key = option ?? resolveActiveOption(meal);
  if (key === "primary") {
    return {
      name: meal.name,
      rows: Array.isArray(meal.rows) ? meal.rows : [],
    };
  }
  const alt = getMealAlternatives(meal)[key];
  if (!alt) {
    return { name: meal.name, rows: Array.isArray(meal.rows) ? meal.rows : [] };
  }
  return {
    name: alt.name,
    rows: Array.isArray(alt.rows) ? alt.rows : [],
  };
}

export function hasAlternative(meal: MealWithOptions): boolean {
  return getMealAlternatives(meal).length > 0;
}

export function canAddAlternative(meal: MealWithOptions): boolean {
  return getMealAlternatives(meal).length < MAX_MEAL_ALTERNATIVES;
}

export function mealOptionChoices(
  meal: MealWithOptions
): Array<{ key: MealOptionKey; label: string }> {
  const choices: Array<{ key: MealOptionKey; label: string }> = [
    { key: "primary", label: meal.name },
  ];
  getMealAlternatives(meal).forEach((alt, index) => {
    choices.push({ key: index, label: alt.name || `Alternative ${index + 1}` });
  });
  return choices;
}

export function mealHasOptionContent(meal: MealWithOptions): boolean {
  if ((meal.rows?.length ?? 0) > 0) return true;
  return getMealAlternatives(meal).some((alt) => (alt.rows?.length ?? 0) > 0);
}

export function sanitizeMealForSave(meal: MealWithOptions): MealWithOptions {
  const alternatives = getMealAlternatives(meal).map((alt) => ({
    name: String(alt.name ?? "").trim() || "Alternative",
    rows: filterValidRows(alt.rows ?? []),
  }));

  const activeIdx = resolveActiveAlternativeIndex(meal);
  return {
    name: String(meal.name ?? "").trim() || "Meal",
    rows: filterValidRows(meal.rows ?? []),
    alternatives,
    alternative: alternatives[0] ?? null,
    activeAlternativeIndex: activeIdx,
    activeOption: activeIdx == null ? "primary" : "alternative",
  };
}

export function setMealActiveOption(meal: MealWithOptions, option: MealOptionKey): MealWithOptions {
  if (option === "primary") {
    return { ...meal, activeOption: "primary", activeAlternativeIndex: null };
  }
  const alts = getMealAlternatives(meal);
  if (option < 0 || option >= alts.length) return meal;
  return {
    ...meal,
    alternatives: alts,
    alternative: alts[0] ?? null,
    activeOption: "alternative",
    activeAlternativeIndex: option,
  };
}

export function appendAlternative(
  meal: MealWithOptions,
  alt: MealAlternative
): MealWithOptions {
  const alts = [...getMealAlternatives(meal), alt];
  return {
    ...meal,
    alternatives: alts,
    alternative: alts[0] ?? null,
    activeOption: "alternative",
    activeAlternativeIndex: alts.length - 1,
  };
}

export function removeAlternativeAt(meal: MealWithOptions, index: number): MealWithOptions {
  const alts = getMealAlternatives(meal).filter((_, i) => i !== index);
  const activeIdx = resolveActiveAlternativeIndex(meal);
  let nextActive: number | null = activeIdx;
  if (activeIdx === index) nextActive = null;
  else if (activeIdx != null && activeIdx > index) nextActive = activeIdx - 1;

  return {
    ...meal,
    alternatives: alts,
    alternative: alts[0] ?? null,
    activeAlternativeIndex: nextActive,
    activeOption: nextActive == null ? "primary" : "alternative",
  };
}

export function updateActiveOptionName(meal: MealWithOptions, name: string): MealWithOptions {
  const idx = resolveActiveAlternativeIndex(meal);
  if (idx == null) return { ...meal, name };
  const alts = getMealAlternatives(meal).map((alt, i) =>
    i === idx ? { ...alt, name } : alt
  );
  return {
    ...meal,
    alternatives: alts,
    alternative: alts[0] ?? null,
  };
}

export function mutateActiveOptionRows(
  meal: MealWithOptions,
  updater: (rows: MealRow[]) => MealRow[]
): MealWithOptions {
  const idx = resolveActiveAlternativeIndex(meal);
  if (idx == null) {
    return { ...meal, rows: updater(meal.rows ?? []) };
  }
  const alts = getMealAlternatives(meal).map((alt, i) =>
    i === idx ? { ...alt, rows: updater(alt.rows ?? []) } : alt
  );
  return {
    ...meal,
    alternatives: alts,
    alternative: alts[0] ?? null,
  };
}

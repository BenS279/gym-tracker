import type { MealRow } from "./ingredientServings";

export type MealOptionKey = "primary" | "alternative";

export interface MealAlternative {
  name: string;
  rows: MealRow[];
}

export interface MealWithOptions {
  name: string;
  rows: MealRow[];
  alternative?: MealAlternative | null;
  activeOption?: MealOptionKey;
}

export function resolveActiveOption(meal: MealWithOptions): MealOptionKey {
  if (meal.activeOption === "alternative" && meal.alternative) {
    return "alternative";
  }
  return "primary";
}

export function mealOptionView(
  meal: MealWithOptions,
  option?: MealOptionKey
): { name: string; rows: MealRow[] } {
  const key = option ?? resolveActiveOption(meal);
  if (key === "alternative" && meal.alternative) {
    return {
      name: meal.alternative.name,
      rows: Array.isArray(meal.alternative.rows) ? meal.alternative.rows : [],
    };
  }
  return {
    name: meal.name,
    rows: Array.isArray(meal.rows) ? meal.rows : [],
  };
}

export function hasAlternative(meal: MealWithOptions): boolean {
  return meal.alternative != null;
}

export function filterValidRows(rows: MealRow[]): MealRow[] {
  return rows.filter((row) => row.ingredientId > 0 && row.weightGrams > 0);
}

export function sanitizeMealForSave(meal: MealWithOptions): MealWithOptions {
  const activeOption = resolveActiveOption(meal);
  const out: MealWithOptions = {
    name: String(meal.name ?? "").trim() || "Meal",
    rows: filterValidRows(meal.rows ?? []),
    activeOption,
  };
  if (meal.alternative) {
    out.alternative = {
      name: String(meal.alternative.name ?? "").trim() || "Alternative",
      rows: filterValidRows(meal.alternative.rows ?? []),
    };
  }
  return out;
}

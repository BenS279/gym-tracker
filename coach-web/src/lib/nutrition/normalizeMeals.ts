import type { MealRow } from "./ingredientServings";
import type { IngredientCatalogItem, Meal } from "./mealMacros";
import { defaultMealsFromCatalog } from "./mealPlanDay";

export const MIN_MEALS = 1;
export const MAX_MEALS = 12;

function toNumber(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function normalizeMealRows(rowsRaw: unknown): MealRow[] {
  if (!Array.isArray(rowsRaw)) return [];
  return rowsRaw
    .map((row) => ({
      ingredientId: Number((row as MealRow).ingredientId) || 0,
      weightGrams: Math.max(0, toNumber((row as MealRow).weightGrams)),
    }))
    .filter((row) => row.ingredientId > 0 && row.weightGrams > 0);
}

function normalizeAlternative(raw: Record<string, unknown>, fallbackName: string) {
  return {
    name: String(raw.name || fallbackName),
    rows: normalizeMealRows(raw.rows),
  };
}

export function normalizeMealsFromApi(
  rawMeals: unknown,
  catalog: IngredientCatalogItem[],
  fallback?: (catalog: IngredientCatalogItem[]) => Meal[]
): Meal[] {
  const defaultMeals =
    typeof fallback === "function" ? fallback : defaultMealsFromCatalog;
  if (
    !Array.isArray(rawMeals) ||
    rawMeals.length < MIN_MEALS ||
    rawMeals.length > MAX_MEALS
  ) {
    return defaultMeals(catalog);
  }
  return rawMeals.map((meal, idx) => {
    const raw = meal as Record<string, unknown>;
    const name = String(raw.name || `Meal ${idx + 1}`);
    const rows = normalizeMealRows(raw.rows);
    const alternatives = [];

    if (Array.isArray(raw.alternatives)) {
      for (const item of raw.alternatives) {
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        alternatives.push(normalizeAlternative(item as Record<string, unknown>, `${name} (alt)`));
      }
    }

    const altRaw = raw.alternative;
    if (
      alternatives.length === 0 &&
      altRaw != null &&
      typeof altRaw === "object" &&
      !Array.isArray(altRaw)
    ) {
      alternatives.push(normalizeAlternative(altRaw as Record<string, unknown>, `${name} (alt)`));
    }

    let activeAlternativeIndex: number | null = null;
    const rawIdx = raw.activeAlternativeIndex;
    if (rawIdx != null && Number.isInteger(Number(rawIdx))) {
      const parsed = Number(rawIdx);
      if (parsed >= 0 && parsed < alternatives.length) activeAlternativeIndex = parsed;
    } else if (raw.activeOption === "alternative" && alternatives.length > 0) {
      activeAlternativeIndex = 0;
    }

    return {
      name,
      rows,
      alternatives,
      alternative: alternatives[0] ?? null,
      activeAlternativeIndex,
      activeOption: activeAlternativeIndex == null ? "primary" : "alternative",
    };
  });
}

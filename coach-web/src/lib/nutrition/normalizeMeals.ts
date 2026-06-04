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
    const entry: Meal = { name, rows, activeOption: "primary" };

    const altRaw = raw.alternative;
    if (altRaw != null && typeof altRaw === "object" && !Array.isArray(altRaw)) {
      const alt = altRaw as Record<string, unknown>;
      entry.alternative = {
        name: String(alt.name || `${name} (alt)`),
        rows: normalizeMealRows(alt.rows),
      };
      entry.activeOption =
        raw.activeOption === "alternative" ? "alternative" : "primary";
    }
    return entry;
  });
}

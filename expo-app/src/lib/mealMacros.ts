import { effectiveGrams, isItemMode, normalizeIngredient, type MealRow } from "./ingredientServings";

export interface IngredientCatalogItem {
  id: number;
  name: string;
  kcalPer100g?: number;
  proteinPer100g?: number;
  carbsPer100g?: number;
  fatPer100g?: number;
  trackMode?: "grams" | "items";
  gramsPerItem?: number;
  itemLabel?: string;
  kcalPerItem?: number;
  proteinPerItem?: number;
  carbsPerItem?: number;
  fatPerItem?: number;
}

export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

import {
  mealOptionView,
  resolveActiveOption,
  type MealAlternative,
  type MealOptionKey,
  type MealWithOptions,
} from "./mealVariants";

export type { MealAlternative, MealOptionKey, MealWithOptions };

export type Meal = MealWithOptions;

function toNumber(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function ingredientById(
  catalog: IngredientCatalogItem[],
  id: number
): IngredientCatalogItem | null {
  return catalog.find((x) => Number(x.id) === Number(id)) ?? null;
}

export function rowMacros(
  row: MealRow,
  catalog: IngredientCatalogItem[]
): MacroTotals {
  const ingredient = ingredientById(catalog, row.ingredientId);
  if (!ingredient) return { calories: 0, protein: 0, carbs: 0, fat: 0 };

  const grams = effectiveGrams(row);
  if (grams <= 0) return { calories: 0, protein: 0, carbs: 0, fat: 0 };

  if (isItemMode(ingredient)) {
    const serving = normalizeIngredient(ingredient);
    const qty = grams / serving.gramsPerItem;
    const perItemFactor = serving.gramsPerItem / 100;
    return {
      calories: qty * toNumber(ingredient.kcalPer100g) * perItemFactor,
      protein: qty * toNumber(ingredient.proteinPer100g) * perItemFactor,
      carbs: qty * toNumber(ingredient.carbsPer100g) * perItemFactor,
      fat: qty * toNumber(ingredient.fatPer100g) * perItemFactor,
    };
  }

  const ratio = grams / 100;
  return {
    calories: ratio * toNumber(ingredient.kcalPer100g),
    protein: ratio * toNumber(ingredient.proteinPer100g),
    carbs: ratio * toNumber(ingredient.carbsPer100g),
    fat: ratio * toNumber(ingredient.fatPer100g),
  };
}

export function mealTotals(meal: Meal, catalog: IngredientCatalogItem[]): MacroTotals {
  return (meal.rows || []).reduce(
    (acc, row) => {
      const m = rowMacros(row, catalog);
      acc.calories += m.calories;
      acc.protein += m.protein;
      acc.carbs += m.carbs;
      acc.fat += m.fat;
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

export function slotTotals(meal: Meal, catalog: IngredientCatalogItem[]): MacroTotals {
  return mealTotals(mealOptionView(meal), catalog);
}

export function dailyTotalsFromMeals(
  meals: Meal[],
  catalog: IngredientCatalogItem[]
): MacroTotals {
  if (!Array.isArray(meals)) {
    return { calories: 0, protein: 0, carbs: 0, fat: 0 };
  }
  return meals.reduce(
    (acc, meal) => {
      const t = slotTotals(meal, catalog);
      acc.calories += t.calories;
      acc.protein += t.protein;
      acc.carbs += t.carbs;
      acc.fat += t.fat;
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

export { mealOptionView, resolveActiveOption };

/** Whole-number macros for UI — same rounding for per-meal and daily totals. */
export function roundMacrosForDisplay(totals: MacroTotals): MacroTotals {
  return {
    calories: Math.round(totals.calories),
    protein: Math.round(totals.protein),
    carbs: Math.round(totals.carbs),
    fat: Math.round(totals.fat),
  };
}

export function formatCaloriesDisplay(n: number): string {
  return String(Math.round(n));
}

export function formatGramMacroDisplay(n: number): string {
  return `${Math.round(n)}g`;
}

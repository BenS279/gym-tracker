import type { MealPlanDay } from "./mealPlanDay";
import type { IngredientCatalogItem, Meal } from "./mealMacros";
import { formatCaloriesDisplay, mealTotals, roundMacrosForDisplay } from "./mealMacros";
import { mealOptionChoices, mealOptionView, type MealOptionKey } from "./mealVariants";
import { normalizeMealsFromApi } from "./normalizeMeals";

export interface MealPlanPickerOption {
  key: string;
  planMealIndex: number;
  option: MealOptionKey;
  name: string;
  summary: string;
}

export function planMealHasFoods(meal: Meal): boolean {
  return mealOptionChoices(meal).some(
    ({ key }) => mealOptionView(meal, key).rows.length > 0
  );
}

export function mealPlanPickerOptions(
  planMeals: Meal[],
  catalog: IngredientCatalogItem[]
): MealPlanPickerOption[] {
  const options: MealPlanPickerOption[] = [];

  planMeals.forEach((meal, planMealIndex) => {
    mealOptionChoices(meal).forEach(({ key, label }) => {
      const view = mealOptionView(meal, key);
      if (view.rows.length === 0) return;

      const totals = roundMacrosForDisplay(
        mealTotals({ ...meal, name: view.name, rows: view.rows }, catalog)
      );
      const foodLabel = `${view.rows.length} food${view.rows.length === 1 ? "" : "s"}`;
      const prefix = key !== "primary" ? `${label} · ` : "";

      options.push({
        key: `${planMealIndex}-${key === "primary" ? "primary" : key}`,
        planMealIndex,
        option: key,
        name: view.name,
        summary: `${prefix}${formatCaloriesDisplay(totals.calories)} · ${foodLabel}`,
      });
    });
  });

  return options;
}

export const MAX_LOG_MEALS = 12;

export const DEFAULT_LOG_MEALS: Meal[] = [
  { name: "Breakfast", rows: [], activeOption: "primary" },
  { name: "Lunch", rows: [], activeOption: "primary" },
  { name: "Dinner", rows: [], activeOption: "primary" },
];

export function defaultLogMeals(): Meal[] {
  return DEFAULT_LOG_MEALS.map((m) => ({ ...m, rows: [] }));
}

export function normalizeDailyLogFromApi(rawMeals: unknown): Meal[] {
  if (!Array.isArray(rawMeals) || rawMeals.length === 0) {
    return defaultLogMeals();
  }
  if (rawMeals.length > MAX_LOG_MEALS) {
    return normalizeMealsFromApi(
      rawMeals.slice(0, MAX_LOG_MEALS),
      [],
      () => defaultLogMeals()
    );
  }
  return normalizeMealsFromApi(rawMeals, [], () => defaultLogMeals());
}

export function sanitizeMealForLogSave(meal: Meal): Meal {
  return {
    name: String(meal.name || "Meal").trim().slice(0, 80) || "Meal",
    rows: (meal.rows || [])
      .map((row) => ({
        ingredientId: Number(row.ingredientId) || 0,
        weightGrams: Math.max(0, Number(row.weightGrams) || 0),
      }))
      .filter((row) => row.ingredientId > 0 && row.weightGrams > 0),
    activeOption: "primary",
  };
}

export function targetPlanFromCheckIn(trainedToday: boolean | null | undefined): MealPlanDay {
  if (trainedToday === false) return "rest";
  return "training";
}

export async function loadPlanMealsForTarget(
  targetPlan: MealPlanDay,
  catalog: IngredientCatalogItem[],
  fetchJson: (path: string) => Promise<{ meals: unknown }>
): Promise<Meal[]> {
  const apiPath =
    targetPlan === "rest" ? "/rest-day-meals.php" : "/training-day-meals.php";
  const data = await fetchJson(apiPath);
  return normalizeMealsFromApi(data.meals, catalog, () => []);
}

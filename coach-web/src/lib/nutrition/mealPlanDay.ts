import type { IngredientCatalogItem, Meal } from "./mealMacros";

export type MealPlanDay = "training" | "rest";

export function defaultMealsFromCatalog(_catalog: IngredientCatalogItem[]): Meal[] {
  return [
    { name: "Meal 1", rows: [] },
    { name: "Meal 2", rows: [] },
    { name: "Meal 3", rows: [] },
    { name: "Meal 4", rows: [] },
    { name: "Meal 5", rows: [] },
  ];
}

export const MEAL_PLAN_DAY_LABELS: Record<MealPlanDay, string> = {
  training: "Training day meals",
  rest: "Rest day meals",
};

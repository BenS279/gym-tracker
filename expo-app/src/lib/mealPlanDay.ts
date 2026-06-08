import type { IngredientCatalogItem, Meal } from "./mealMacros";
import { syncRestMealsToRoadmap, syncTrainingMealsToRoadmap } from "./roadmapMealSync";

export type MealPlanDay = "training" | "rest";

export const MEAL_PLAN_DAY_CONFIG: Record<
  MealPlanDay,
  {
    apiPath: string;
    dailyTitle: string;
    syncRoadmap: typeof syncTrainingMealsToRoadmap;
    defaultMeals: (catalog: IngredientCatalogItem[]) => Meal[];
  }
> = {
  training: {
    apiPath: "/training-day-meals.php",
    dailyTitle: "Daily training day totals",
    syncRoadmap: syncTrainingMealsToRoadmap,
    defaultMeals: defaultMealsFromCatalog,
  },
  rest: {
    apiPath: "/rest-day-meals.php",
    dailyTitle: "Daily rest day totals",
    syncRoadmap: syncRestMealsToRoadmap,
    defaultMeals: defaultMealsFromCatalog,
  },
};

/** Default 5-meal scaffold with no pre-filled ingredients. */
export function defaultMealsFromCatalog(_catalog: IngredientCatalogItem[]): Meal[] {
  return [
    { name: "Meal 1", rows: [] },
    { name: "Meal 2", rows: [] },
    { name: "Meal 3", rows: [] },
    { name: "Meal 4", rows: [] },
    { name: "Meal 5", rows: [] },
  ];
}

export function mealPlanDayFromParam(raw: string | string[] | undefined): MealPlanDay | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (v === "rest") return "rest";
  if (v === "training") return "training";
  return null;
}

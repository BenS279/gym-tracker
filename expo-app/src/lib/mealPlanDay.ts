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

function ingredientIdByName(catalog: IngredientCatalogItem[], name: string): number {
  const found = catalog.find(
    (x) => String(x.name).toLowerCase() === String(name).toLowerCase()
  );
  return found ? Number(found.id) : 0;
}

/** Default 5-meal scaffold (Meal 1 pre-filled from catalog when available). */
export function defaultMealsFromCatalog(catalog: IngredientCatalogItem[]): Meal[] {
  return [
    {
      name: "Meal 1",
      rows: [
        { ingredientId: ingredientIdByName(catalog, "Quaker Rolled Oats"), weightGrams: 70 },
        { ingredientId: ingredientIdByName(catalog, "Per4m Protein Powder"), weightGrams: 50 },
        { ingredientId: ingredientIdByName(catalog, "Tesco Clear Honey"), weightGrams: 10 },
        { ingredientId: ingredientIdByName(catalog, "Almond Milk"), weightGrams: 180 },
        { ingredientId: ingredientIdByName(catalog, "Lindt 70% Dark Chocolate"), weightGrams: 20 },
      ].filter((r) => r.ingredientId > 0),
    },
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

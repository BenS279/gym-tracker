import type { IngredientCatalogItem, Meal } from "./mealMacros";

export type MealPlanDay = "training" | "rest";

function ingredientIdByName(catalog: IngredientCatalogItem[], name: string): number {
  const found = catalog.find(
    (x) => String(x.name).toLowerCase() === String(name).toLowerCase()
  );
  return found ? Number(found.id) : 0;
}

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

export const MEAL_PLAN_DAY_LABELS: Record<MealPlanDay, string> = {
  training: "Training day meals",
  rest: "Rest day meals",
};

import { query } from "../db.js";
import { mealPlanUsesIngredient } from "./meal-plan-content.js";

/** True if any user's meal plan references this catalog ingredient. */
export async function ingredientUsedInAnyMealPlan(ingredientId: number): Promise<boolean> {
  for (const table of ["training_day_meals", "rest_day_meals"] as const) {
    const res = await query<{ meals_json: unknown }>(`SELECT meals_json FROM ${table}`);
    for (const row of res.rows) {
      if (mealPlanUsesIngredient(row.meals_json, ingredientId)) {
        return true;
      }
    }
  }
  return false;
}

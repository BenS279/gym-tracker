import type { Meal } from "../services/roadmap-sync.js";

function rowsUseIngredient(rows: unknown, ingredientId: number): boolean {
  if (!Array.isArray(rows)) return false;
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    if (Math.trunc(Number((row as { ingredientId?: number }).ingredientId)) === ingredientId) {
      return true;
    }
  }
  return false;
}

export function mealsHaveContent(meals: unknown): boolean {
  if (!Array.isArray(meals)) return false;
  return meals.some((meal) => {
    if (!meal || typeof meal !== "object") return false;
    const m = meal as {
      rows?: unknown[];
      alternatives?: Array<{ rows?: unknown[] }>;
      alternative?: { rows?: unknown[] };
    };
    if (Array.isArray(m.rows) && m.rows.length > 0) return true;
    if (Array.isArray(m.alternatives)) {
      for (const alt of m.alternatives) {
        if (Array.isArray(alt?.rows) && alt.rows.length > 0) return true;
      }
    }
    if (Array.isArray(m.alternative?.rows) && m.alternative.rows.length > 0) return true;
    return false;
  });
}

export function mealPlanUsesIngredient(meals: unknown, ingredientId: number): boolean {
  if (!Array.isArray(meals)) return false;
  for (const meal of meals) {
    if (!meal || typeof meal !== "object") continue;
    const m = meal as {
      rows?: unknown[];
      alternatives?: Array<{ rows?: unknown[] }>;
      alternative?: { rows?: unknown[] };
    };
    if (rowsUseIngredient(m.rows, ingredientId)) return true;
    if (Array.isArray(m.alternatives)) {
      for (const alt of m.alternatives) {
        if (rowsUseIngredient(alt?.rows, ingredientId)) return true;
      }
    }
    if (rowsUseIngredient(m.alternative?.rows, ingredientId)) return true;
  }
  return false;
}

export function collectIngredientIdsFromMeals(
  meals: Meal[],
  previous: Meal[] | null
): Set<number> {
  const ids = new Set<number>();

  const addFrom = (list: Meal[]) => {
    for (const meal of list) {
      for (const row of meal.rows ?? []) {
        if (row.ingredientId > 0) ids.add(row.ingredientId);
      }
      for (const alt of meal.alternatives ?? []) {
        for (const row of alt.rows ?? []) {
          if (row.ingredientId > 0) ids.add(row.ingredientId);
        }
      }
      if (meal.alternative?.rows) {
        for (const row of meal.alternative.rows) {
          if (row.ingredientId > 0) ids.add(row.ingredientId);
        }
      }
    }
  };

  addFrom(meals);
  if (previous) addFrom(previous);
  return ids;
}

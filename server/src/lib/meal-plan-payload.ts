import { jsonError } from "./http.js";
import {
  MAX_MEAL_ALTERNATIVES,
  normalizeMealRows,
  parseMealAlternativesFromRaw,
  type MealAlternative,
} from "./meal-options.js";
import type { Meal } from "../services/roadmap-sync.js";

export const MIN_MEALS = 1;
export const MAX_MEALS = 12;

export function sanitizeMealsPayload(meals: unknown): Meal[] {
  if (!Array.isArray(meals) || meals.length < MIN_MEALS || meals.length > MAX_MEALS) {
    jsonError(400, `Between ${MIN_MEALS} and ${MAX_MEALS} meals are required.`);
  }

  const out: Meal[] = [];
  meals.forEach((meal, idx) => {
    if (!meal || typeof meal !== "object" || Array.isArray(meal)) {
      jsonError(400, "Each meal must be an object.");
    }
    const row = meal as Record<string, unknown>;
    let name = row.name != null ? String(row.name).trim() : "";
    if (!name) name = `Meal ${idx + 1}`;
    if (name.length > 80) name = name.slice(0, 80);

    const rowsRaw = row.rows;
    if (!Array.isArray(rowsRaw)) {
      jsonError(400, "Each meal must include rows array.");
    }

    const cleanRows = normalizeMealRows(rowsRaw);
    const altMeta = parseMealAlternativesFromRaw(row, name);

    if (Array.isArray(row.alternatives) && row.alternatives.length > MAX_MEAL_ALTERNATIVES) {
      jsonError(400, `Each meal can have at most ${MAX_MEAL_ALTERNATIVES} alternatives.`);
    }

    const entry: Meal = {
      name,
      rows: cleanRows,
      alternatives: altMeta.alternatives,
      alternative: altMeta.alternative,
      activeAlternativeIndex: altMeta.activeAlternativeIndex,
      activeOption: altMeta.activeOption,
    };

    out.push(entry);
  });

  return out;
}

export type { MealAlternative };

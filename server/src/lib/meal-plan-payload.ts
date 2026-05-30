import { jsonError } from "./http.js";
import type { Meal } from "../services/roadmap-sync.js";

function validNumber(value: unknown): number {
  if (value == null || !Number.isFinite(Number(value))) {
    jsonError(400, "Invalid numeric value in meals payload.");
  }
  const n = Number(value);
  if (n < 0) {
    jsonError(400, "Invalid non-negative number in meals payload.");
  }
  return n;
}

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

    const cleanRows: Meal["rows"] = [];
    for (const r of rowsRaw) {
      if (!r || typeof r !== "object" || Array.isArray(r)) continue;
      const mealRow = r as Record<string, unknown>;
      const ingredientId = Math.trunc(Number(mealRow.ingredientId ?? 0));
      const weightGrams = validNumber(mealRow.weightGrams ?? 0);
      if (ingredientId <= 0 || weightGrams <= 0) continue;
      cleanRows.push({ ingredientId, weightGrams });
    }

    const entry: Meal = { name, rows: cleanRows };
    const altRaw = row.alternative;
    if (altRaw != null && typeof altRaw === "object" && !Array.isArray(altRaw)) {
      const alt = altRaw as Record<string, unknown>;
      let altName = alt.name != null ? String(alt.name).trim() : "";
      if (!altName) altName = `${name} (alt)`;
      if (altName.length > 80) altName = altName.slice(0, 80);
      const altRowsRaw = alt.rows;
      const cleanAltRows: Meal["rows"] = [];
      if (Array.isArray(altRowsRaw)) {
        for (const r of altRowsRaw) {
          if (!r || typeof r !== "object" || Array.isArray(r)) continue;
          const mealRow = r as Record<string, unknown>;
          const ingredientId = Math.trunc(Number(mealRow.ingredientId ?? 0));
          const weightGrams = validNumber(mealRow.weightGrams ?? 0);
          if (ingredientId <= 0 || weightGrams <= 0) continue;
          cleanAltRows.push({ ingredientId, weightGrams });
        }
      }
      entry.alternative = { name: altName, rows: cleanAltRows };
      entry.activeOption =
        row.activeOption === "alternative" ? "alternative" : "primary";
    } else {
      entry.activeOption = "primary";
    }

    out.push(entry);
  });

  return out;
}

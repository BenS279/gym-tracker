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

export const MAX_DAILY_LOG_MEALS = 12;

export function sanitizeDailyNutritionLogPayload(meals: unknown): Meal[] {
  if (!Array.isArray(meals)) {
    jsonError(400, "meals must be an array.");
  }
  if (meals.length > MAX_DAILY_LOG_MEALS) {
    jsonError(400, `At most ${MAX_DAILY_LOG_MEALS} meals are allowed.`);
  }
  if (meals.length === 0) {
    return [];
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

    out.push({ name, rows: cleanRows, activeOption: "primary" });
  });

  return out;
}

export function sanitizeTargetPlan(raw: unknown): "training" | "rest" {
  return raw === "rest" ? "rest" : "training";
}

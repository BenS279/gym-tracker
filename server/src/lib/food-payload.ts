import { jsonError } from "./http.js";
import { resolveServingAtSave } from "./serving-at-save.js";

export interface SanitizedFoodPayload {
  id: number;
  name: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string | null;
}

export function macroValue(body: Record<string, unknown>, key: string): number {
  if (body[key] == null || (typeof body[key] !== "number" && typeof body[key] !== "string")) {
    jsonError(400, `Invalid ${key}. Must be a number >= 0.`);
  }
  const n = Number(body[key]);
  if (!Number.isFinite(n) || n < 0) {
    jsonError(400, `Invalid ${key}. Must be >= 0.`);
  }
  return n;
}

export function sanitizeFoodPayload(
  body: Record<string, unknown>,
  requireId: boolean
): SanitizedFoodPayload {
  const id = body.id != null ? Math.trunc(Number(body.id)) : 0;
  if (requireId && id <= 0) {
    jsonError(400, "Valid food id is required.");
  }
  const name = String(body.name ?? "").trim();
  if (!name) {
    jsonError(400, "Food name is required.");
  }
  const trackMode = body.trackMode === "items" ? "items" : "grams";
  const rawGrams =
    body.gramsPerItem != null && !Number.isNaN(Number(body.gramsPerItem))
      ? Number(body.gramsPerItem)
      : null;
  const itemLabel = body.itemLabel != null ? String(body.itemLabel).trim() : null;

  if (trackMode === "items" && (rawGrams == null || rawGrams <= 0)) {
    jsonError(400, "Grams per item is required when tracking by individual items.");
  }

  const serving = resolveServingAtSave({
    name,
    trackMode,
    gramsPerItem: rawGrams != null && rawGrams > 0 ? rawGrams : null,
    itemLabel,
  });
  return {
    id,
    name: name.slice(0, 120),
    kcalPer100g: macroValue(body, "kcalPer100g"),
    proteinPer100g: macroValue(body, "proteinPer100g"),
    carbsPer100g: macroValue(body, "carbsPer100g"),
    fatPer100g: macroValue(body, "fatPer100g"),
    trackMode: serving.trackMode,
    gramsPerItem: serving.gramsPerItem,
    itemLabel: serving.itemLabel,
  };
}

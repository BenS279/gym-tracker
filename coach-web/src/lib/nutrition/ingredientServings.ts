import type { IngredientCatalogItem } from "./mealMacros";

export type IngredientServing = Pick<
  IngredientCatalogItem,
  | "name"
  | "trackMode"
  | "gramsPerItem"
  | "itemLabel"
  | "kcalPer100g"
  | "proteinPer100g"
  | "carbsPer100g"
  | "fatPer100g"
  | "kcalPerItem"
  | "proteinPerItem"
  | "carbsPerItem"
  | "fatPerItem"
>;

export interface MealRow {
  ingredientId: number;
  weightGrams: number;
}

function toNumber(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Trust trackMode / gramsPerItem from the API — no client-side name guessing. */
export function normalizeIngredient(ing: IngredientServing | null | undefined) {
  if (!ing || typeof ing !== "object") {
    return { trackMode: "grams" as const, gramsPerItem: 0, itemLabel: "" };
  }

  const trackMode = ing.trackMode === "items" ? "items" : "grams";
  const gramsPerItem = toNumber(ing.gramsPerItem);
  const itemLabel = String(ing.itemLabel ?? "").trim().slice(0, 40) || "item";

  if (trackMode === "items" && gramsPerItem > 0) {
    return { trackMode: "items" as const, gramsPerItem, itemLabel };
  }

  return { trackMode: "grams" as const, gramsPerItem: 0, itemLabel: "" };
}

export function isItemMode(ing: IngredientServing | null | undefined): boolean {
  const n = normalizeIngredient(ing);
  return n.trackMode === "items" && n.gramsPerItem > 0;
}

export function effectiveGrams(row: MealRow | null | undefined): number {
  return Math.max(0, toNumber(row?.weightGrams));
}

export function quantityFromRow(
  row: MealRow,
  ing: IngredientServing | null | undefined
): number {
  const grams = effectiveGrams(row);
  if (!isItemMode(ing)) return grams;
  return grams / normalizeIngredient(ing).gramsPerItem;
}

export function gramsFromQuantity(
  qty: unknown,
  ing: IngredientServing | null | undefined
): number {
  const q = Math.max(0, toNumber(qty));
  if (!isItemMode(ing)) return q;
  return q * normalizeIngredient(ing).gramsPerItem;
}

export function formatQuantity(qty: number): string {
  const q = toNumber(qty);
  if (Math.abs(q - Math.round(q)) < 0.05) return String(Math.round(q));
  return String(Math.round(q * 10) / 10);
}

export function formatQuantityDisplay(
  row: MealRow,
  ing: IngredientServing | null | undefined
): string {
  if (!isItemMode(ing)) return `${formatQuantity(effectiveGrams(row))}g`;
  const qty = quantityFromRow(row, ing);
  const label = normalizeIngredient(ing).itemLabel;
  return `${formatQuantity(qty)} ${label}`;
}

export function defaultQuantityForNewRow(ing: IngredientServing | null | undefined): number {
  return isItemMode(ing) ? 1 : 100;
}

export function defaultWeightGramsForNewRow(ing: IngredientServing | null | undefined): number {
  return gramsFromQuantity(defaultQuantityForNewRow(ing), ing);
}

export function formatMacrosPerItemLine(ing: {
  name?: string;
  trackMode?: string;
  gramsPerItem?: number | null;
  itemLabel?: string | null;
  kcalPer100g?: number;
  proteinPer100g?: number;
  carbsPer100g?: number;
  fatPer100g?: number;
  kcalPerItem?: number;
  proteinPerItem?: number;
  carbsPerItem?: number;
  fatPerItem?: number;
}): string | null {
  if (ing.kcalPerItem != null) {
    const label = ing.itemLabel ?? "item";
    return `${Math.round(ing.kcalPerItem)} cal · P ${(ing.proteinPerItem ?? 0).toFixed(1)} · C ${(ing.carbsPerItem ?? 0).toFixed(1)} · F ${(ing.fatPerItem ?? 0).toFixed(1)} per ${label}`;
  }
  const n = normalizeIngredient(ing as IngredientServing);
  if (n.trackMode !== "items" || n.gramsPerItem <= 0) return null;
  const factor = n.gramsPerItem / 100;
  const kcal = (ing.kcalPer100g ?? 0) * factor;
  const p = (ing.proteinPer100g ?? 0) * factor;
  const c = (ing.carbsPer100g ?? 0) * factor;
  const f = (ing.fatPer100g ?? 0) * factor;
  return `${Math.round(kcal)} cal · P ${p.toFixed(1)} · C ${c.toFixed(1)} · F ${f.toFixed(1)} per ${n.itemLabel}`;
}

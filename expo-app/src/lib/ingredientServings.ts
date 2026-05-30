import { reconcileStoredServing, resolveAutoGramsPerItem, guessItemLabel } from "./inferIngredientServing";

interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface IngredientServing {
  name?: string;
  trackMode?: "grams" | "items";
  gramsPerItem?: number;
  itemLabel?: string;
}

function toNumber(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function normalizeIngredient(ing: IngredientServing | null | undefined) {
  if (!ing || typeof ing !== "object") {
    return { trackMode: "grams" as const, gramsPerItem: 0, itemLabel: "" };
  }
  const name = String(ing.name ?? "").trim();
  if (ing.trackMode === "items") {
    const label =
      String(ing.itemLabel ?? "")
        .trim()
        .slice(0, 40) || guessItemLabel(name);
    const stored =
      ing.gramsPerItem != null && Number(ing.gramsPerItem) > 0
        ? Number(ing.gramsPerItem)
        : null;
    const gramsPerItem = stored ?? resolveAutoGramsPerItem(name, null, label);
    return { trackMode: "items" as const, gramsPerItem, itemLabel: label };
  }
  return { trackMode: "grams" as const, gramsPerItem: 0, itemLabel: "" };
}

export function isItemMode(ing: IngredientServing | null | undefined): boolean {
  const n = normalizeIngredient(ing);
  return n.trackMode === "items" && n.gramsPerItem > 0;
}

export interface MealRow {
  ingredientId: number;
  weightGrams: number;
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

export function amountColumnLabel(): string {
  return "Amount";
}

export function defaultQuantityForNewRow(ing: IngredientServing | null | undefined): number {
  return isItemMode(ing) ? 1 : 100;
}

export function defaultWeightGramsForNewRow(
  ing: IngredientServing | null | undefined
): number {
  return gramsFromQuantity(defaultQuantityForNewRow(ing), ing);
}

export function inputStep(_ing: IngredientServing | null | undefined): string {
  return "1";
}

export interface MacroPer100gFields {
  kcalPer100g?: number;
  proteinPer100g?: number;
  carbsPer100g?: number;
  fatPer100g?: number;
}

/** Macros for one unit (bar, bag, etc.) derived from per-100g values and serving size. */
export function macrosPerItem(
  ing: (IngredientServing & MacroPer100gFields) | null | undefined
): MacroTotals | null {
  if (!isItemMode(ing)) return null;
  const n = normalizeIngredient(ing);
  const factor = n.gramsPerItem / 100;
  return {
    calories: toNumber(ing?.kcalPer100g) * factor,
    protein: toNumber(ing?.proteinPer100g) * factor,
    carbs: toNumber(ing?.carbsPer100g) * factor,
    fat: toNumber(ing?.fatPer100g) * factor,
  };
}

export function formatMacrosPerItemLine(
  ing: (IngredientServing & MacroPer100gFields) | null | undefined
): string | null {
  const perItem = macrosPerItem(ing);
  if (!perItem) return null;
  const label = normalizeIngredient(ing).itemLabel || "item";
  const grams = normalizeIngredient(ing).gramsPerItem;
  return `Per 1 ${label} (${grams}g): ${Math.round(perItem.calories)} cal · P ${perItem.protein.toFixed(1)} · C ${perItem.carbs.toFixed(1)} · F ${perItem.fat.toFixed(1)}`;
}

/** Resolved item label when switching to item mode (serving weight is automatic). */
export function suggestedItemLabel(name: string): string {
  return reconcileStoredServing({ name, trackMode: "items" }).itemLabel;
}

export function sanitizeServingPayload(item: {
  id?: unknown;
  trackMode?: unknown;
  gramsPerItem?: unknown;
  itemLabel?: unknown;
}) {
  const id = Number(item?.id);
  if (!Number.isFinite(id) || id <= 0) return null;

  const trackMode = item?.trackMode === "items" ? "items" : "grams";
  if (trackMode === "grams") {
    return { id, trackMode: "grams" as const, gramsPerItem: null, itemLabel: null };
  }

  const gramsPerItem = toNumber(item.gramsPerItem);
  if (gramsPerItem <= 0) return null;

  const itemLabel = String(item.itemLabel || "item").trim().slice(0, 40) || "item";
  return { id, trackMode: "items" as const, gramsPerItem, itemLabel };
}

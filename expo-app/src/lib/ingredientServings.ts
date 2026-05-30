import { reconcileStoredServing } from "./inferIngredientServing";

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
  const reconciled = reconcileStoredServing({
    name,
    trackMode: ing.trackMode === "items" ? "items" : "grams",
    gramsPerItem: ing.gramsPerItem,
    itemLabel: ing.itemLabel,
  });
  if (reconciled.trackMode !== "items") {
    return { trackMode: "grams" as const, gramsPerItem: 0, itemLabel: "" };
  }
  return {
    trackMode: "items" as const,
    gramsPerItem: reconciled.gramsPerItem,
    itemLabel: reconciled.itemLabel,
  };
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

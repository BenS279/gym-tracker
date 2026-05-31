import { parseItemServing } from "./item-serving.js";

export interface FrozenServing {
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string | null;
}

/**
 * Store exactly what the admin or member chose — no product-name heuristics.
 */
export function resolveServingAtSave(input: {
  name: string;
  trackMode: "grams" | "items";
  gramsPerItem?: number | null;
  itemLabel?: string | null;
}): FrozenServing {
  if (input.trackMode !== "items") {
    return { trackMode: "grams", gramsPerItem: null, itemLabel: null };
  }

  const gramsPerItem =
    input.gramsPerItem != null && Number(input.gramsPerItem) > 0
      ? Number(input.gramsPerItem)
      : null;
  const itemLabel =
    String(input.itemLabel ?? "")
      .trim()
      .slice(0, 40) || "item";

  if (gramsPerItem == null) {
    return { trackMode: "grams", gramsPerItem: null, itemLabel: null };
  }

  return {
    trackMode: "items",
    gramsPerItem,
    itemLabel,
  };
}

/** Open Food Facts import — package data only, not name pattern matching. */
export function resolveServingFromPackage(input: {
  productName: string;
  servingSize?: string | null;
  servingQuantity?: unknown;
  productQuantity?: unknown;
  quantity?: unknown;
  nutriments?: Record<string, number | string>;
  macrosPer100g: {
    kcalPer100g: number;
    proteinPer100g: number;
    carbsPer100g: number;
    fatPer100g: number;
  };
}): FrozenServing {
  const parsed = parseItemServing(input);
  if (parsed.trackMode === "items" && parsed.gramsPerItem != null) {
    return {
      trackMode: "items",
      gramsPerItem: parsed.gramsPerItem,
      itemLabel: parsed.itemLabel,
    };
  }
  return { trackMode: "grams", gramsPerItem: null, itemLabel: null };
}

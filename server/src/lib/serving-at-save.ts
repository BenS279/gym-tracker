import {
  guessItemLabel,
  inferServingFromProductName,
  parseItemServing,
  resolveAutoGramsPerItem,
} from "./item-serving.js";

export interface FrozenServing {
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string | null;
}

/**
 * Resolve serving once when the user saves or imports a food. Result is stored in DB
 * and must not be re-inferred on read.
 */
export function resolveServingAtSave(input: {
  name: string;
  trackMode: "grams" | "items";
  gramsPerItem?: number | null;
  itemLabel?: string | null;
}): FrozenServing {
  const name = String(input.name ?? "").trim();
  if (input.trackMode !== "items") {
    return inferServingFromProductName(name);
  }

  const label =
    String(input.itemLabel ?? "")
      .trim()
      .slice(0, 40) || guessItemLabel(name);
  const rawGrams =
    input.gramsPerItem != null && Number(input.gramsPerItem) > 0
      ? Number(input.gramsPerItem)
      : null;
  const gramsPerItem = resolveAutoGramsPerItem(name, rawGrams, label);

  return {
    trackMode: "items",
    gramsPerItem,
    itemLabel: label,
  };
}

/** OFF / register import — use package serving data, not name heuristics alone. */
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

import type { IngredientCatalogItem } from "./mealMacros";

export interface FoodSearchHit {
  source: "catalog";
  id: number;
  name: string;
  category: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  trackMode?: "grams" | "items";
  gramsPerItem?: number | null;
  itemLabel?: string;
  kcalPerItem?: number;
  proteinPerItem?: number;
  carbsPerItem?: number;
  fatPerItem?: number;
}

export function enrichCatalogItem(
  base: Omit<IngredientCatalogItem, "trackMode" | "gramsPerItem" | "itemLabel"> & {
    trackMode?: "grams" | "items";
    gramsPerItem?: number | null;
    itemLabel?: string | null;
    kcalPerItem?: number;
    proteinPerItem?: number;
    carbsPerItem?: number;
    fatPerItem?: number;
  }
): IngredientCatalogItem {
  if (base.trackMode === "items" && (base.gramsPerItem ?? 0) > 0) {
    return {
      ...base,
      trackMode: "items",
      gramsPerItem: Number(base.gramsPerItem),
      itemLabel: base.itemLabel ?? "item",
    };
  }
  return {
    ...base,
    trackMode: "grams",
    gramsPerItem: undefined,
    itemLabel: undefined,
  };
}

export function apiIngredientToCatalogItem(raw: unknown): IngredientCatalogItem | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = Number(row.id);
  const name = String(row.name ?? "").trim();
  if (!Number.isFinite(id) || id <= 0 || !name) return null;
  return enrichCatalogItem({
    id,
    name,
    kcalPer100g: Number(row.kcalPer100g) || 0,
    proteinPer100g: Number(row.proteinPer100g) || 0,
    carbsPer100g: Number(row.carbsPer100g) || 0,
    fatPer100g: Number(row.fatPer100g) || 0,
    trackMode: row.trackMode === "items" ? "items" : "grams",
    gramsPerItem:
      row.gramsPerItem != null && Number(row.gramsPerItem) > 0
        ? Number(row.gramsPerItem)
        : null,
    itemLabel: row.itemLabel != null ? String(row.itemLabel) : null,
    kcalPerItem: row.kcalPerItem != null ? Number(row.kcalPerItem) : undefined,
    proteinPerItem: row.proteinPerItem != null ? Number(row.proteinPerItem) : undefined,
    carbsPerItem: row.carbsPerItem != null ? Number(row.carbsPerItem) : undefined,
    fatPerItem: row.fatPerItem != null ? Number(row.fatPerItem) : undefined,
  });
}

export function hitToCatalogItem(hit: FoodSearchHit): IngredientCatalogItem {
  return enrichCatalogItem({
    id: Number(hit.id),
    name: hit.name,
    kcalPer100g: hit.kcalPer100g,
    proteinPer100g: hit.proteinPer100g,
    carbsPer100g: hit.carbsPer100g,
    fatPer100g: hit.fatPer100g,
    trackMode: hit.trackMode,
    gramsPerItem: hit.gramsPerItem,
    itemLabel: hit.itemLabel,
    kcalPerItem: hit.kcalPerItem,
    proteinPerItem: hit.proteinPerItem,
    carbsPerItem: hit.carbsPerItem,
    fatPerItem: hit.fatPerItem,
  });
}

import { apiFetch } from "../api/client";
import type { IngredientCatalogItem } from "./mealMacros";

export type FoodSearchSource = "catalog" | "cofid" | "openfoodfacts";

export interface FoodSearchHit {
  source: FoodSearchSource;
  id?: number;
  foodCode?: string;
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
  matchScore?: number;
}

export function isCatalogHit(hit: FoodSearchHit): hit is FoodSearchHit & { id: number } {
  return hit.source === "catalog" && Number(hit.id) > 0;
}

export function needsImport(hit: FoodSearchHit): hit is FoodSearchHit & { foodCode: string } {
  return hit.source !== "catalog" && Boolean(hit.foodCode);
}

export function sourceLabel(source: FoodSearchSource): string {
  if (source === "catalog") return "Your foods";
  if (source === "cofid") return "CoFID";
  return "Open Food Facts";
}

export function isItemFood(food: FoodSearchHit): boolean {
  return food.trackMode === "items" && (food.gramsPerItem ?? 0) > 0;
}

export function formatFoodMacros(food: FoodSearchHit): string {
  if (isItemFood(food) && food.kcalPerItem != null) {
    const label = food.itemLabel || "item";
    const grams = food.gramsPerItem ?? 0;
    return `Per 1 ${label} (${grams}g): ${Math.round(food.kcalPerItem)} cal · P ${(food.proteinPerItem ?? 0).toFixed(1)} · C ${(food.carbsPerItem ?? 0).toFixed(1)} · F ${(food.fatPerItem ?? 0).toFixed(1)}`;
  }
  return `${Math.round(food.kcalPer100g)} cal/100g · P ${food.proteinPer100g.toFixed(1)} · C ${food.carbsPer100g.toFixed(1)} · F ${food.fatPer100g.toFixed(1)}`;
}

/** Trust API serving fields — do not re-guess on the client. */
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

export function hitKey(hit: FoodSearchHit): string {
  if (isCatalogHit(hit)) return `c-${hit.id}`;
  return hit.foodCode ?? hit.name;
}

export interface FoodSearchApiResponse {
  results: FoodSearchHit[];
  offSkipped?: boolean;
  resultCount?: number;
}

let searchAbort: AbortController | null = null;

/**
 * One request: your catalog first (ranked on server), then CoFID + Open Food Facts.
 */
export async function searchFoods(
  q: string,
  extended: boolean
): Promise<FoodSearchApiResponse> {
  const trimmed = q.trim();
  if (trimmed.length < 2) {
    return { results: [], resultCount: 0 };
  }

  searchAbort?.abort();
  searchAbort = new AbortController();

  const enc = encodeURIComponent(trimmed);
  const url = extended
    ? `/ingredients.php/search?q=${enc}&extended=1`
    : `/ingredients.php/search?q=${enc}`;

  const data = await apiFetch<FoodSearchApiResponse>(url, {
    signal: searchAbort.signal,
  });

  const results = Array.isArray(data.results) ? data.results : [];
  return {
    results,
    offSkipped: data.offSkipped,
    resultCount: results.length,
  };
}

/** @deprecated Use searchFoods — kept for compatibility */
export async function searchFoodsProgressive(
  q: string,
  extended: boolean,
  callbacks?: {
    onLocalResults?: (results: FoodSearchHit[]) => void;
    onExtendedResults?: (results: FoodSearchHit[], offSkipped?: boolean) => void;
  }
): Promise<FoodSearchApiResponse> {
  const data = await searchFoods(q, extended);
  callbacks?.onLocalResults?.(data.results);
  callbacks?.onExtendedResults?.(data.results, data.offSkipped);
  return data;
}

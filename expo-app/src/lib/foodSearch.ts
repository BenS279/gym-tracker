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
}

/** Your catalog first, then CoFID / Open Food Facts from extended search. */
export function mergeSearchResults(local: FoodSearchHit[], extended: FoodSearchHit[]): FoodSearchHit[] {
  const seen = new Set<string>();
  const out: FoodSearchHit[] = [];
  const add = (hit: FoodSearchHit) => {
    const key = hitKey(hit);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(hit);
  };

  for (const hit of local) {
    if (hit.source === "catalog") add(hit);
  }
  for (const hit of extended) {
    if (hit.source === "catalog") add(hit);
  }
  for (const hit of local) {
    if (hit.source !== "catalog") add(hit);
  }
  for (const hit of extended) {
    if (hit.source !== "catalog") add(hit);
  }
  return out;
}

/** Local catalog first, then CoFID / Open Food Facts (streams local hits before extended finishes). */
export async function searchFoodsProgressive(
  q: string,
  extended: boolean,
  callbacks?: {
    onLocalResults?: (results: FoodSearchHit[]) => void;
    onExtendedResults?: (results: FoodSearchHit[], offSkipped?: boolean) => void;
  }
): Promise<FoodSearchApiResponse> {
  const enc = encodeURIComponent(q);
  const localUrl = `/ingredients.php/search?q=${enc}`;
  const extendedUrl = `/ingredients.php/search?q=${enc}&extended=1`;

  if (!extended) {
    const local = await apiFetch<FoodSearchApiResponse>(localUrl);
    const localResults = Array.isArray(local.results) ? local.results : [];
    callbacks?.onLocalResults?.(localResults);
    return { results: localResults, offSkipped: local.offSkipped };
  }

  const localPromise = apiFetch<FoodSearchApiResponse>(localUrl);
  const extendedPromise = apiFetch<FoodSearchApiResponse>(extendedUrl);

  const local = await localPromise;
  const localResults = Array.isArray(local.results) ? local.results : [];
  callbacks?.onLocalResults?.(localResults);

  const full = await extendedPromise;
  const extendedResults = Array.isArray(full.results) ? full.results : [];
  const merged = mergeSearchResults(localResults, extendedResults);
  callbacks?.onExtendedResults?.(merged, full.offSkipped);

  return {
    results: merged,
    offSkipped: full.offSkipped,
  };
}

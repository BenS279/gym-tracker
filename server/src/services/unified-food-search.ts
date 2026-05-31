import { scoreFoodRegisterName } from "../lib/food-search-ranking.js";

import {
  searchIngredientCatalog,
  type UnifiedFoodSearchHit as CatalogHit,
} from "./catalog-food-search.js";
import {
  searchLocalFoodRegister,
  type FoodRegisterSearchResult,
} from "./local-food-register.js";
import {
  normalizeSearchTokens,
  searchOpenFoodFactsWithScores,
  type ParsedOffProduct,
} from "./open-food-facts.js";

export type { CatalogHit };

export interface RegisterFoodSearchHit {
  source: "cofid" | "openfoodfacts";
  foodCode: string;
  name: string;
  category: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  trackMode?: "grams" | "items";
  gramsPerItem?: number | null;
  itemLabel?: string;
  kcalPerItem?: number | null;
  proteinPerItem?: number | null;
  carbsPerItem?: number | null;
  fatPerItem?: number | null;
  matchScore: number;
}

export type UnifiedFoodSearchHit = CatalogHit | RegisterFoodSearchHit;

export interface UnifiedFoodSearchResponse {
  results: UnifiedFoodSearchHit[];
  stage: "catalog" | "cofid" | "openfoodfacts" | "mixed" | "none";
  offSkipped?: boolean;
}

const CATALOG_BOOST = 800;
const COFID_BOOST = 100;
const OFF_BOOST = 0;
const MAX_RESULTS = 50;
const MAX_CATALOG_RESULTS = 40;
const OFF_TIMEOUT_MS = 8_000;

function registerToHit(item: FoodRegisterSearchResult, score: number): RegisterFoodSearchHit {
  const source = item.source === "openfoodfacts" ? "openfoodfacts" : "cofid";
  const boost = source === "cofid" ? COFID_BOOST : OFF_BOOST;
  const hit: RegisterFoodSearchHit = {
    source,
    foodCode: item.foodCode,
    name: item.name,
    category: item.category,
    kcalPer100g: item.kcalPer100g,
    proteinPer100g: item.proteinPer100g,
    carbsPer100g: item.carbsPer100g,
    fatPer100g: item.fatPer100g,
    trackMode: item.trackMode,
    gramsPerItem: item.gramsPerItem,
    itemLabel: item.itemLabel,
    matchScore: score + boost,
  };

  if (item.trackMode === "items" && item.gramsPerItem != null) {
    return {
      ...hit,
      kcalPerItem: item.kcalPerItem,
      proteinPerItem: item.proteinPerItem,
      carbsPerItem: item.carbsPerItem,
      fatPerItem: item.fatPerItem,
    };
  }

  return hit;
}

function offProductToHit(product: ParsedOffProduct, score: number): RegisterFoodSearchHit {
  const hit: RegisterFoodSearchHit = {
    source: "openfoodfacts",
    foodCode: `off:${product.code}`,
    name: product.name,
    category: product.category || "Packaged food",
    kcalPer100g: product.kcalPer100g,
    proteinPer100g: product.proteinPer100g,
    carbsPer100g: product.carbsPer100g,
    fatPer100g: product.fatPer100g,
    trackMode: product.trackMode,
    gramsPerItem: product.gramsPerItem,
    itemLabel: product.itemLabel,
    matchScore: score + OFF_BOOST,
  };

  if (product.trackMode === "items" && product.gramsPerItem != null) {
    return {
      ...hit,
      kcalPerItem: product.kcalPerItem,
      proteinPerItem: product.proteinPerItem,
      carbsPerItem: product.carbsPerItem,
      fatPerItem: product.fatPerItem,
    };
  }

  return hit;
}

async function searchOffWithTimeout(query: string, limit: number): Promise<RegisterFoodSearchHit[]> {
  const timeout = new Promise<RegisterFoodSearchHit[]>((resolve) => {
    setTimeout(() => resolve([]), OFF_TIMEOUT_MS);
  });

  const work = (async () => {
    const scored = await searchOpenFoodFactsWithScores(query, limit);
    return scored.map((entry) => offProductToHit(entry.product, entry.score));
  })();

  return Promise.race([work, timeout]);
}

function mergeAndRank(
  catalog: CatalogHit[],
  register: RegisterFoodSearchHit[],
  off: RegisterFoodSearchHit[]
): UnifiedFoodSearchHit[] {
  const seenCatalogIds = new Set<number>();
  const seenFoodCodes = new Set<string>();
  const merged: UnifiedFoodSearchHit[] = [];

  const tryAdd = (hit: UnifiedFoodSearchHit) => {
    if (hit.source === "catalog") {
      if (seenCatalogIds.has(hit.id)) return;
      seenCatalogIds.add(hit.id);
    } else if (hit.foodCode) {
      if (seenFoodCodes.has(hit.foodCode)) return;
      seenFoodCodes.add(hit.foodCode);
    }
    merged.push(hit);
  };

  const catalogBoosted = catalog
    .map((h) => ({
      ...h,
      matchScore: (h.matchScore ?? 0) + CATALOG_BOOST,
    }))
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));

  const external = [...register, ...off].sort(
    (a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0)
  );

  for (const hit of catalogBoosted) {
    tryAdd(hit);
  }

  for (const hit of external) {
    tryAdd(hit);
    if (merged.length >= MAX_RESULTS) break;
  }

  return merged.slice(0, MAX_RESULTS);
}

function detectStage(hits: UnifiedFoodSearchHit[]): UnifiedFoodSearchResponse["stage"] {
  if (hits.length === 0) return "none";
  const sources = new Set(hits.map((h) => h.source));
  if (sources.size > 1) return "mixed";
  if (sources.has("catalog")) return "catalog";
  if (sources.has("cofid")) return "cofid";
  return "openfoodfacts";
}

function registerHitsFromRows(
  catalog: CatalogHit[],
  registerRows: FoodRegisterSearchResult[],
  tokens: string[],
  phrase: string
): RegisterFoodSearchHit[] {
  const catalogNames = new Set(catalog.map((h) => h.name.trim().toLowerCase()));
  const register: RegisterFoodSearchHit[] = [];

  for (const row of registerRows) {
    const score = scoreFoodRegisterName(row.name, tokens, phrase);
    if (score <= 0) continue;
    if (catalogNames.has(row.name.trim().toLowerCase())) continue;
    register.push(registerToHit(row, score));
  }

  return register;
}

export async function searchUnifiedFoods(
  query: string,
  options?: { extended?: boolean }
): Promise<UnifiedFoodSearchResponse> {
  const q = query.trim();
  if (q.length < 2) {
    return { results: [], stage: "none" };
  }

  const tokens = normalizeSearchTokens(q);
  const phrase = tokens.join(" ");

  const catalog = await searchIngredientCatalog(q, MAX_CATALOG_RESULTS);

  if (!options?.extended) {
    const results = mergeAndRank(catalog, [], []);
    return { results, stage: detectStage(results) };
  }

  const registerRows = await searchLocalFoodRegister(q, MAX_RESULTS).catch(
    () => [] as FoodRegisterSearchResult[]
  );
  const register = registerHitsFromRows(catalog, registerRows, tokens, phrase);

  let off: RegisterFoodSearchHit[] = [];
  let offSkipped = false;
  off = await searchOffWithTimeout(q, 40);
  offSkipped = off.length === 0;

  const results = mergeAndRank(catalog, register, off);
  return {
    results,
    stage: detectStage(results),
    offSkipped,
  };
}

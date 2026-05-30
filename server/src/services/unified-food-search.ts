import { scoreFoodRegisterName } from "../lib/food-search-ranking.js";

import {

  searchIngredientCatalog,

  type UnifiedFoodSearchHit as CatalogHit,

} from "./catalog-food-search.js";

import {

  searchLocalFoodRegister,

  type FoodRegisterSearchResult,

} from "./local-food-register.js";

import { normalizeSearchTokens, searchOpenFoodFacts, type ParsedOffProduct } from "./open-food-facts.js";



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

  /** True when Open Food Facts was skipped or timed out (local results still returned). */

  offSkipped?: boolean;

}



const CATALOG_BOOST = 600;

const COFID_BOOST = 80;

const OFF_BOOST = 0;

const MAX_RESULTS = 12;

const OFF_TIMEOUT_MS = 5_000;

const CATALOG_STRONG_COUNT = 3;

const CATALOG_STRONG_SCORE = 200;

const MERGED_STRONG_SCORE = 400;



function nameKey(name: string): string {

  return name.trim().toLowerCase().replace(/\s+/g, " ");

}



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

  return { ...hit, trackMode: "grams", gramsPerItem: null };

}



async function searchOffWithTimeout(

  query: string,

  limit: number

): Promise<RegisterFoodSearchHit[]> {

  const timeout = new Promise<RegisterFoodSearchHit[]>((resolve) => {

    setTimeout(() => resolve([]), OFF_TIMEOUT_MS);

  });



  const work = (async () => {

    const products = await searchOpenFoodFacts(query, limit);

    return products.map((product, idx) => offProductToHit(product, 360 - idx * 12));

  })();



  return Promise.race([work, timeout]);

}



function mergeAndRank(

  catalog: CatalogHit[],

  register: RegisterFoodSearchHit[],

  off: RegisterFoodSearchHit[]

): UnifiedFoodSearchHit[] {

  const seenNames = new Set<string>();

  const seenCodes = new Set<string>();

  const merged: UnifiedFoodSearchHit[] = [];



  const tryAdd = (hit: UnifiedFoodSearchHit) => {

    const nk = nameKey(hit.name);

    if (seenNames.has(nk)) return;

    if ("foodCode" in hit && hit.foodCode) {

      if (seenCodes.has(hit.foodCode)) return;

      seenCodes.add(hit.foodCode);

    }

    seenNames.add(nk);

    merged.push(hit);

  };



  const catalogBoosted = catalog.map((h) => ({

    ...h,

    matchScore: (h.matchScore ?? 0) + CATALOG_BOOST,

  }));



  const all = [...catalogBoosted, ...register, ...off].sort(

    (a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0)

  );



  for (const hit of all) {

    tryAdd(hit);

    if (merged.length >= MAX_RESULTS) break;

  }



  return merged;

}



function detectStage(hits: UnifiedFoodSearchHit[]): UnifiedFoodSearchResponse["stage"] {

  if (hits.length === 0) return "none";

  const sources = new Set(hits.map((h) => h.source));

  if (sources.size > 1) return "mixed";

  if (sources.has("catalog")) return "catalog";

  if (sources.has("cofid")) return "cofid";

  return "openfoodfacts";

}



function isCatalogStrongEnough(catalog: CatalogHit[]): boolean {

  if (catalog.length >= CATALOG_STRONG_COUNT) return true;

  const top = catalog[0]?.matchScore ?? 0;

  return catalog.length >= 1 && top >= CATALOG_STRONG_SCORE;

}



function registerHitsFromRows(

  catalog: CatalogHit[],

  registerRows: FoodRegisterSearchResult[],

  tokens: string[],

  phrase: string

): RegisterFoodSearchHit[] {

  const seenNames = new Set(catalog.map((h) => nameKey(h.name)));

  const register: RegisterFoodSearchHit[] = [];



  for (const row of registerRows) {

    if (seenNames.has(nameKey(row.name))) continue;

    const score = scoreFoodRegisterName(row.name, tokens, phrase);

    if (score <= 0) continue;

    register.push(registerToHit(row, score));

    seenNames.add(nameKey(row.name));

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



  const catalog = await searchIngredientCatalog(q, 8);



  if (!options?.extended) {

    const results = mergeAndRank(catalog, [], []);

    return { results, stage: detectStage(results) };

  }



  if (isCatalogStrongEnough(catalog)) {

    const results = mergeAndRank(catalog, [], []);

    return { results, stage: "catalog", offSkipped: false };

  }



  const registerRows = await searchLocalFoodRegister(q, 8).catch(

    () => [] as FoodRegisterSearchResult[]

  );

  const register = registerHitsFromRows(catalog, registerRows, tokens, phrase);



  const mergedLocal = mergeAndRank(catalog, register, []);

  const topScore = mergedLocal[0]?.matchScore ?? 0;

  const needOff = mergedLocal.length < MAX_RESULTS && topScore < MERGED_STRONG_SCORE;



  let off: RegisterFoodSearchHit[] = [];

  let offSkipped = false;



  if (needOff) {

    off = await searchOffWithTimeout(q, 5);

    offSkipped = off.length === 0;

  }



  const results = mergeAndRank(catalog, register, off);

  return {

    results,

    stage: detectStage(results),

    offSkipped,

  };

}



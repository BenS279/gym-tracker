import {
  getLocalFoodRegisterItem,
  localFoodRegisterCount,
  searchLocalFoodRegister,
  upsertLocalFoodRegisterFromOff,
  type FoodRegisterSearchResult,
} from "./local-food-register.js";
import { searchOpenFoodFacts } from "./open-food-facts.js";
import { ukCofidRegisterMeta } from "./uk-cofid-register.js";

export type { FoodRegisterSearchResult };

const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const searchCache = new Map<string, { at: number; results: FoodRegisterSearchResult[] }>();

export async function searchFoodRegister(
  query: string,
  options?: { online?: boolean }
): Promise<FoodRegisterSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const cacheKey = `${options?.online ? "on:" : "loc:"}${q.toLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.at < SEARCH_CACHE_TTL_MS) {
    return cached.results;
  }

  const localCount = await localFoodRegisterCount();
  if (localCount === 0 && !options?.online) {
    throw new Error(
      "UK food list is not set up. In the server folder run: npm run db:setup then npm run db:seed-food-register"
    );
  }

  let results = await searchLocalFoodRegister(q, 5);
  if (results.length > 0) {
    searchCache.set(cacheKey, { at: Date.now(), results });
    return results;
  }

  if (!options?.online) {
    searchCache.set(cacheKey, { at: Date.now(), results: [] });
    return [];
  }

  const offResults = await searchOpenFoodFacts(q);
  if (offResults.length === 0) {
    searchCache.set(cacheKey, { at: Date.now(), results: [] });
    return [];
  }

  const cachedOff = await upsertLocalFoodRegisterFromOff(offResults[0]);
  results = [cachedOff];
  searchCache.set(cacheKey, { at: Date.now(), results });
  return results;
}

export async function getFoodRegisterItem(
  foodCode: string
): Promise<FoodRegisterSearchResult | null> {
  const code = String(foodCode || "").trim();
  if (!code) return null;

  if (code.startsWith("off:")) {
    const { fetchOpenFoodFactsProduct } = await import("./open-food-facts.js");
    const product = await fetchOpenFoodFactsProduct(code.slice(4));
    if (product) return upsertLocalFoodRegisterFromOff(product);
  }

  return getLocalFoodRegisterItem(code);
}

export async function foodRegisterMeta() {
  let cofidSource = "McCance & Widdowson CoFID";
  try {
    cofidSource = ukCofidRegisterMeta().source;
  } catch {
    /* optional file metadata */
  }
  const localCount = await localFoodRegisterCount();
  return {
    localFoodCount: localCount,
    cofidSource,
    onlineSource: "Open Food Facts (branded products, on request)",
    searchMode: localCount > 0 ? "local" : "needs_seed",
    hint:
      localCount > 0
        ? "Generic UK foods search instantly from your database."
        : "Run npm run db:setup then npm run db:seed-food-register in server/ to enable instant search.",
  };
}

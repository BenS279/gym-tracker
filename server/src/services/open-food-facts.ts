import { coreSearchPhrase, partitionSearchTokens } from "../lib/food-search-tokens.js";
import {
  macrosForGrams,
  parseItemServing,
  type MacroPer100g,
} from "../lib/item-serving.js";

const OFF_SEARCH_HOST = "https://world.openfoodfacts.org";
const OFF_PRODUCT_HOSTS = ["https://world.openfoodfacts.org", "https://uk.openfoodfacts.org"];
const OFF_SEARCH_TIMEOUT_MS = 12_000;
const OFF_PAGE_SIZE = "48";
const OFF_SEARCH_FIELDS =
  "code,product_name,brands,nutriments,countries_tags,serving_size,serving_quantity,product_quantity,quantity";
const OFF_PRODUCT_FIELDS = OFF_SEARCH_FIELDS;

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "with",
  "uk",
  "gb",
  "of",
  "in",
]);

const NOISE_PHRASES = [
  "weighed with",
  "homemade",
  "takeaway",
  "recipe",
  "composite",
  "retail",
  "samples",
  "assumed",
];

export interface OffProductRow {
  code: string;
  product_name?: string;
  brands?: string;
  countries_tags?: string[];
  nutriments?: Record<string, number | string>;
  serving_size?: string;
  serving_quantity?: number | string;
  product_quantity?: number | string;
  quantity?: string;
}

export interface ParsedOffProduct {
  code: string;
  name: string;
  brand: string;
  category: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  isUk: boolean;
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string;
  kcalPerItem: number | null;
  proteinPerItem: number | null;
  carbsPerItem: number | null;
  fatPerItem: number | null;
  packCount: number;
}

function num(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeSearchTokens(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .replace(/['']/g, "")
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function normalizeHaystack(text: string): string {
  return text.toLowerCase().replace(/[''\u2019]/g, "");
}

function tokenMatches(hayRaw: string, token: string): boolean {
  const hay = normalizeHaystack(hayRaw);
  if (hay.includes(token)) return true;
  if (token.length > 4 && hay.includes(token.slice(0, -1))) return true;
  if (token.endsWith("s") && token.length > 3 && hay.includes(token.slice(0, -1))) return true;
  return false;
}

function optionalOffTokenSatisfied(hay: string, token: string, core: string[]): boolean {
  if (tokenMatches(hay, token)) return true;
  if ((token === "bar" || token === "bars") && core.includes("squares")) {
    return /\bsquares?\b/.test(hay);
  }
  return false;
}

function matchedTokenCount(hay: string, tokens: string[]): number {
  const { core, optional } = partitionSearchTokens(tokens);
  let n = core.filter((token) => tokenMatches(hay, token)).length;
  n += optional.filter((token) => optionalOffTokenSatisfied(hay, token, core)).length;
  return n;
}

function requiredTokenMatches(tokens: string[]): number {
  const { core } = partitionSearchTokens(tokens);
  if (core.length <= 1) return 1;
  if (core.length === 2) return 2;
  return core.length;
}

export function buildProductLabel(product: OffProductRow): string {
  const name = String(product.product_name || "").trim();
  const brand = String(product.brands || "")
    .split(",")[0]
    ?.trim();
  if (!name) return brand || "Unknown product";
  if (!brand) return name;
  if (name.toLowerCase().includes(brand.toLowerCase())) return name;
  return `${brand} ${name}`;
}

export function parseOffProduct(product: OffProductRow): ParsedOffProduct | null {
  const nut = product.nutriments || {};
  let kcal = num(nut["energy-kcal_100g"]);
  if (kcal == null || kcal > 950) {
    const kj = num(nut["energy_100g"]);
    kcal = kj != null && kj > 0 ? kj / 4.184 : null;
  }
  const protein = num(nut.proteins_100g) ?? 0;
  const carbs = num(nut.carbohydrates_100g) ?? 0;
  const fat = num(nut.fat_100g) ?? 0;

  if (kcal == null || kcal <= 0) {
    if (protein + carbs + fat <= 0) return null;
    kcal = protein * 4 + carbs * 4 + fat * 9;
  }
  if (kcal > 950) return null;

  const label = buildProductLabel(product).slice(0, 120);
  const brand = String(product.brands || "").split(",")[0]?.trim() || "";
  const isUk = (product.countries_tags || []).some(
    (tag) => tag === "en:united-kingdom" || tag === "united-kingdom"
  );

  const macrosPer100g: MacroPer100g = {
    kcalPer100g: Math.round(kcal * 10) / 10,
    proteinPer100g: Math.round(protein * 10) / 10,
    carbsPer100g: Math.round(carbs * 10) / 10,
    fatPer100g: Math.round(fat * 10) / 10,
  };

  const serving = parseItemServing({
    productName: label,
    servingSize: product.serving_size,
    servingQuantity: product.serving_quantity,
    productQuantity: product.product_quantity,
    quantity: product.quantity,
    nutriments: product.nutriments,
    macrosPer100g,
  });

  const name =
    serving.cleanName.length >= 3 ? serving.cleanName.slice(0, 120) : label;

  let kcalPerItem: number | null = null;
  let proteinPerItem: number | null = null;
  let carbsPerItem: number | null = null;
  let fatPerItem: number | null = null;

  if (serving.trackMode === "items" && serving.gramsPerItem != null) {
    const perItem = macrosForGrams(macrosPer100g, serving.gramsPerItem);
    kcalPerItem = perItem.kcalPerItem;
    proteinPerItem = perItem.proteinPerItem;
    carbsPerItem = perItem.carbsPerItem;
    fatPerItem = perItem.fatPerItem;
  }

  return {
    code: String(product.code || "").trim(),
    name,
    brand,
    category: brand || "Packaged food",
    ...macrosPer100g,
    isUk,
    trackMode: serving.trackMode,
    gramsPerItem: serving.gramsPerItem,
    itemLabel: serving.itemLabel,
    kcalPerItem,
    proteinPerItem,
    carbsPerItem,
    fatPerItem,
    packCount: serving.packCount,
  };
}

export function scoreOffProduct(
  product: OffProductRow,
  tokens: string[],
  phrase: string
): number {
  if (tokens.length === 0) return 0;

  const hay = normalizeHaystack(`${product.product_name || ""} ${product.brands || ""}`);
  const { core } = partitionSearchTokens(tokens);
  const coreMatched = core.filter((token) => tokenMatches(hay, token)).length;
  const required = requiredTokenMatches(tokens);
  if (coreMatched < required) {
    if (coreMatched >= 1 && core.length >= 2) return coreMatched * 35;
    return 0;
  }

  const matched = matchedTokenCount(hay, tokens);

  for (const noise of NOISE_PHRASES) {
    if (hay.includes(noise)) return 0;
  }

  let score = 0;
  if (phrase && hay.includes(phrase)) score += 500;
  if (hay === phrase) score += 1000;

  for (const token of tokens) {
    if (!tokenMatches(hay, token)) continue;
    const re = new RegExp(`\\b${escapeRegExp(token)}\\b`, "i");
    score += re.test(hay) ? 100 : 70;
  }
  score += matched * 30;

  if ((product.countries_tags || []).includes("en:united-kingdom")) score += 60;

  const parsed = parseOffProduct(product);
  if (parsed) score += 40;

  const nameLen = String(product.product_name || "").length;
  if (nameLen > 0 && nameLen < 60) score += 20;

  const name = String(product.product_name || "").toLowerCase();
  if (/pack of|\(pack|\bmultipack\b|\bx\d+\b/.test(name) && !tokens.includes("pack")) {
    score -= 120;
  }
  if (tokens.includes("bar") && /\bbar\b/.test(name)) score += 90;

  return score;
}

async function fetchOffSearchOnce(query: string, ukOnly: boolean): Promise<OffProductRow[]> {
  const params = new URLSearchParams({
    search_terms: query,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: OFF_PAGE_SIZE,
    fields: OFF_SEARCH_FIELDS,
  });

  if (ukOnly) {
    params.set("tagtype_0", "countries");
    params.set("tag_contains_0", "contains");
    params.set("tag_0", "united-kingdom");
  }

  const res = await fetch(`${OFF_SEARCH_HOST}/cgi/search.pl?${params}`, {
    headers: { "User-Agent": "GymTrackerApp/1.0 (nutrition lookup)" },
    signal: AbortSignal.timeout(OFF_SEARCH_TIMEOUT_MS),
  });

  if (res.status === 429) {
    throw new Error("Product search is busy. Wait a moment and try again.");
  }
  if (!res.ok) {
    throw new Error(`Product search is temporarily unavailable (${res.status}).`);
  }

  const data = (await res.json()) as { products?: OffProductRow[] };
  return Array.isArray(data.products) ? data.products : [];
}

async function fetchOffSearch(query: string, ukOnly: boolean): Promise<OffProductRow[]> {
  try {
    return await fetchOffSearchOnce(query, ukOnly);
  } catch (firstErr) {
    if (firstErr instanceof Error && firstErr.name === "TimeoutError") {
      throw new Error("Product search timed out. Try a shorter or more specific name.");
    }
    try {
      return await fetchOffSearchOnce(query, ukOnly);
    } catch (secondErr) {
      if (secondErr instanceof Error && secondErr.name === "TimeoutError") {
        throw new Error("Product search timed out. Try a shorter or more specific name.");
      }
      throw secondErr instanceof Error ? secondErr : firstErr;
    }
  }
}

function scoreOffProducts(
  products: OffProductRow[],
  tokens: string[],
  phrase: string
): ParsedOffProduct[] {
  const scored = products
    .map((product) => {
      const parsed = parseOffProduct(product);
      if (!parsed) return null;
      return { product: parsed, score: scoreOffProduct(product, tokens, phrase) };
    })
    .filter((entry): entry is { product: ParsedOffProduct; score: number } => entry != null);

  return pickBestMatches(scored);
}

export function dedupeParsedProducts(items: ParsedOffProduct[]): ParsedOffProduct[] {
  const seen = new Set<string>();
  const out: ParsedOffProduct[] = [];
  for (const item of items) {
    const key = item.code || item.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function pickBestMatches(
  scored: { product: ParsedOffProduct; score: number }[],
  limit = 5
): ParsedOffProduct[] {
  const sorted = scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const deduped = dedupeParsedProducts(sorted.map((entry) => entry.product));
  return deduped.slice(0, Math.max(1, limit));
}

async function fetchAndScoreOff(
  searchTerms: string,
  tokens: string[],
  phrase: string,
  limit: number
): Promise<ParsedOffProduct[]> {
  const products = await fetchOffSearch(searchTerms, false);
  if (products.length === 0) return [];

  const scored = products
    .map((product) => {
      const parsed = parseOffProduct(product);
      if (!parsed) return null;
      return { product: parsed, score: scoreOffProduct(product, tokens, phrase) };
    })
    .filter((entry): entry is { product: ParsedOffProduct; score: number } => entry != null);

  return pickBestMatches(scored, limit);
}

export async function searchOpenFoodFacts(
  query: string,
  limit = 5
): Promise<ParsedOffProduct[]> {
  const tokens = normalizeSearchTokens(query);
  if (tokens.length === 0) return [];

  const phrase = tokens.join(" ");
  const corePhrase = coreSearchPhrase(tokens);

  const primary = await fetchAndScoreOff(query, tokens, phrase, limit);
  if (corePhrase.length >= 2 && corePhrase !== query.trim().toLowerCase()) {
    const secondary = await fetchAndScoreOff(corePhrase, tokens, phrase, limit);
    return dedupeParsedProducts([...primary, ...secondary]).slice(0, limit);
  }

  return primary;
}

export async function fetchOpenFoodFactsProduct(
  barcode: string
): Promise<ParsedOffProduct | null> {
  const code = String(barcode || "").trim();
  if (!code) return null;

  for (const host of OFF_PRODUCT_HOSTS) {
    const res = await fetch(
      `${host}/api/v2/product/${code}.json?fields=${encodeURIComponent(OFF_PRODUCT_FIELDS)}`,
      {
        headers: { "User-Agent": "GymTrackerApp/1.0 (nutrition lookup)" },
      }
    );
    if (!res.ok) continue;

    const data = (await res.json()) as { product?: OffProductRow };
    if (!data.product) continue;
    const parsed = parseOffProduct(data.product);
    if (parsed) return parsed;
  }

  return null;
}

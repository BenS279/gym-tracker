import { query } from "../db.js";
import { scoreFoodRegisterName } from "../lib/food-search-ranking.js";
import { coreSearchPhrase } from "../lib/food-search-tokens.js";
import {
  buildCoreTokenOrWhere,
  buildSearchTokenWhere,
  normalizeSearchTokens,
} from "../lib/food-search-sql.js";
import { type ParsedOffProduct } from "./open-food-facts.js";

const REGISTER_CANDIDATE_POOL = 400;

export function foodRegisterResultFromOff(
  product: ParsedOffProduct
): FoodRegisterSearchResult {
  const base: FoodRegisterSearchResult = {
    foodCode: `off:${product.code}`,
    source: "openfoodfacts",
    name: product.name,
    category: product.category || "Packaged food",
    kcalPer100g: product.kcalPer100g,
    proteinPer100g: product.proteinPer100g,
    carbsPer100g: product.carbsPer100g,
    fatPer100g: product.fatPer100g,
    matchQuality: "exact",
    trackMode: product.trackMode,
    gramsPerItem: product.gramsPerItem,
    itemLabel: product.itemLabel,
    packCount: product.packCount,
  };

  if (product.trackMode === "items" && product.gramsPerItem != null) {
    return {
      ...base,
      kcalPerItem: product.kcalPerItem,
      proteinPerItem: product.proteinPerItem,
      carbsPerItem: product.carbsPerItem,
      fatPerItem: product.fatPerItem,
    };
  }

  return base;
}

export interface LocalFoodRegisterRow {
  food_code: string;
  source: string;
  name: string;
  category: string;
  kcal_per_100g: string;
  protein_per_100g: string;
  carbs_per_100g: string;
  fat_per_100g: string;
}

export interface FoodRegisterSearchResult {
  foodCode: string;
  source: "cofid" | "openfoodfacts" | "local";
  name: string;
  category: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  matchQuality: "exact" | "close" | "fallback";
  trackMode?: "grams" | "items";
  gramsPerItem?: number | null;
  itemLabel?: string;
  kcalPerItem?: number | null;
  proteinPerItem?: number | null;
  carbsPerItem?: number | null;
  fatPerItem?: number | null;
  packCount?: number;
}

function rowToResult(row: LocalFoodRegisterRow): FoodRegisterSearchResult {
  const source =
    row.source === "openfoodfacts"
      ? "openfoodfacts"
      : row.source === "cofid"
        ? "cofid"
        : "local";
  return {
    foodCode: row.food_code,
    source,
    name: row.name,
    category: row.category || "Food",
    kcalPer100g: Number(row.kcal_per_100g),
    proteinPer100g: Number(row.protein_per_100g),
    carbsPer100g: Number(row.carbs_per_100g),
    fatPer100g: Number(row.fat_per_100g),
    matchQuality: "exact",
  };
}

/** Extra rows FTS often misses (e.g. "chicken breast" → light meat, raw). */
async function fetchSynonymCandidates(
  tokens: string[]
): Promise<LocalFoodRegisterRow[]> {
  const hayTokens = tokens.map((t) => t.toLowerCase());
  const conditions: string[] = [];
  const params: string[] = [];
  let paramIdx = 1;

  if (hayTokens.includes("chicken") && hayTokens.includes("breast")) {
    conditions.push(
      `(LOWER(search_text) LIKE $${paramIdx} AND (LOWER(search_text) LIKE $${paramIdx + 1} OR LOWER(search_text) LIKE $${paramIdx + 2}))`
    );
    params.push("%chicken%", "%breast%", "%light meat%");
    paramIdx += 3;
  }

  if (conditions.length === 0) return [];

  const res = await query<LocalFoodRegisterRow>(
    `SELECT food_code, source, name, category,
            kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g
     FROM food_register
     WHERE ${conditions.join(" OR ")}
     LIMIT 50`,
    params
  );
  return res.rows;
}

function isMissingFoodRegisterTable(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "42P01"
  );
}

export async function searchLocalFoodRegister(
  searchQuery: string,
  limit = 30
): Promise<FoodRegisterSearchResult[]> {
  const q = searchQuery.trim();
  if (q.length < 2) return [];

  const tokens = normalizeSearchTokens(q);
  if (tokens.length === 0) return [];

  const phrase = tokens.join(" ");

  let rows: LocalFoodRegisterRow[] = [];

  try {
    const { whereSql, params } = buildSearchTokenWhere("search_text", tokens);
    const tokenRes = await query<LocalFoodRegisterRow>(
      `SELECT food_code, source, name, category,
              kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g
       FROM food_register
       WHERE ${whereSql}
       ORDER BY LENGTH(name) ASC
       LIMIT ${REGISTER_CANDIDATE_POOL}`,
      params
    );
    rows = tokenRes.rows;

    if (rows.length < 30) {
      const relaxed = buildCoreTokenOrWhere("search_text", tokens, params.length + 1);
      if (relaxed) {
        const relaxedRes = await query<LocalFoodRegisterRow>(
          `SELECT food_code, source, name, category,
                  kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g
           FROM food_register
           WHERE ${relaxed.whereSql}
           ORDER BY LENGTH(name) ASC
           LIMIT ${REGISTER_CANDIDATE_POOL}`,
          [...params, ...relaxed.params]
        );
        const seenCodes = new Set(rows.map((r) => r.food_code));
        for (const row of relaxedRes.rows) {
          if (!seenCodes.has(row.food_code)) {
            seenCodes.add(row.food_code);
            rows.push(row);
          }
        }
      }
    }

    if (rows.length < 20) {
      try {
        const ftsQuery = coreSearchPhrase(tokens) || q;
        const fts = await query<LocalFoodRegisterRow>(
          `SELECT food_code, source, name, category,
                  kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g
           FROM food_register
           WHERE to_tsvector('english', search_text) @@ plainto_tsquery('english', $1)
           ORDER BY ts_rank(to_tsvector('english', search_text), plainto_tsquery('english', $1)) DESC
           LIMIT $2`,
          [ftsQuery, REGISTER_CANDIDATE_POOL]
        );
        const seenCodes = new Set(rows.map((r) => r.food_code));
        for (const row of fts.rows) {
          if (!seenCodes.has(row.food_code)) {
            seenCodes.add(row.food_code);
            rows.push(row);
          }
        }
      } catch {
        // FTS optional
      }
    }

    const extraRows = await fetchSynonymCandidates(tokens);
    if (extraRows.length > 0) {
      const seenCodes = new Set(rows.map((r) => r.food_code));
      for (const row of extraRows) {
        if (!seenCodes.has(row.food_code)) {
          seenCodes.add(row.food_code);
          rows.push(row);
        }
      }
    }
  } catch (err) {
    if (isMissingFoodRegisterTable(err)) {
      throw new Error(
        "UK food list is not set up. Run npm run db:setup then npm run db:seed-food-register in the server folder."
      );
    }
    throw err;
  }

  const scored = rows
    .map((row) => ({ row, score: scoreFoodRegisterName(row.name, tokens, phrase) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const results: FoodRegisterSearchResult[] = [];
  for (const entry of scored) {
    if (seen.has(entry.row.food_code)) continue;
    seen.add(entry.row.food_code);
    results.push(rowToResult(entry.row));
    if (results.length >= limit) break;
  }

  return results;
}

export async function getLocalFoodRegisterItem(
  foodCode: string
): Promise<FoodRegisterSearchResult | null> {
  const code = String(foodCode || "").trim();
  if (!code) return null;

  const res = await query<LocalFoodRegisterRow>(
    `SELECT food_code, source, name, category,
            kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g
     FROM food_register WHERE food_code = $1 LIMIT 1`,
    [code]
  );
  return res.rows[0] ? rowToResult(res.rows[0]) : null;
}

export async function upsertLocalFoodRegisterFromOff(
  product: ParsedOffProduct
): Promise<FoodRegisterSearchResult> {
  const foodCode = `off:${product.code}`;
  const searchText = `${product.name} ${product.brand} ${product.category}`.toLowerCase();

  await query(
    `INSERT INTO food_register (
       food_code, source, name, category,
       kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, search_text
     ) VALUES ($1, 'openfoodfacts', $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (food_code) DO UPDATE SET
       name = EXCLUDED.name,
       category = EXCLUDED.category,
       kcal_per_100g = EXCLUDED.kcal_per_100g,
       protein_per_100g = EXCLUDED.protein_per_100g,
       carbs_per_100g = EXCLUDED.carbs_per_100g,
       fat_per_100g = EXCLUDED.fat_per_100g,
       search_text = EXCLUDED.search_text`,
    [
      foodCode,
      product.name.slice(0, 200),
      product.category.slice(0, 80),
      product.kcalPer100g,
      product.proteinPer100g,
      product.carbsPer100g,
      product.fatPer100g,
      searchText.slice(0, 500),
    ]
  );

  const row = await getLocalFoodRegisterItem(foodCode);
  if (!row) throw new Error("Could not cache product locally.");
  return foodRegisterResultFromOff(product);
}

export async function localFoodRegisterCount(): Promise<number> {
  try {
    const res = await query<{ c: string }>("SELECT COUNT(*)::text AS c FROM food_register");
    return Number(res.rows[0]?.c) || 0;
  } catch {
    return 0;
  }
}

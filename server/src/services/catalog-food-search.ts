import { query } from "../db.js";
import { ingredientFromCatalogRow } from "../lib/catalog-ingredient.js";
import { scoreFoodRegisterName } from "../lib/food-search-ranking.js";
import {
  buildCoreTokenOrWhere,
  buildSearchTokenWhere,
  normalizeSearchTokens,
} from "../lib/food-search-sql.js";

export interface UnifiedFoodSearchHit {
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
  itemLabel?: string | null;
  kcalPerItem?: number;
  proteinPerItem?: number;
  carbsPerItem?: number;
  fatPerItem?: number;
  matchScore?: number;
}

interface CatalogRow {
  id: number;
  name: string;
  kcal_per_100g: string;
  protein_per_100g: string;
  carbs_per_100g: string;
  fat_per_100g: string;
  track_mode: string;
  grams_per_item: string | null;
  item_label: string | null;
}

const CANDIDATE_POOL = 300;

function rowToHit(row: CatalogRow, score: number): UnifiedFoodSearchHit {
  const ing = ingredientFromCatalogRow(row);
  return {
    source: "catalog",
    id: ing.id,
    name: ing.name,
    category: "Your foods",
    kcalPer100g: ing.kcalPer100g,
    proteinPer100g: ing.proteinPer100g,
    carbsPer100g: ing.carbsPer100g,
    fatPer100g: ing.fatPer100g,
    trackMode: ing.trackMode,
    gramsPerItem: ing.gramsPerItem,
    itemLabel: ing.itemLabel,
    kcalPerItem: ing.kcalPerItem,
    proteinPerItem: ing.proteinPerItem,
    carbsPerItem: ing.carbsPerItem,
    fatPerItem: ing.fatPerItem,
    matchScore: score,
  };
}

export async function searchIngredientCatalog(
  searchQuery: string,
  limit = 30
): Promise<UnifiedFoodSearchHit[]> {
  const q = searchQuery.trim();
  if (q.length < 2) return [];

  const tokens = normalizeSearchTokens(q);
  if (tokens.length === 0) return [];

  const phrase = tokens.join(" ");
  const { whereSql, params } = buildSearchTokenWhere("name", tokens);

  const res = await query<CatalogRow>(
    `SELECT id, name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
            track_mode, grams_per_item, item_label
     FROM ingredient_catalog
     WHERE ${whereSql}
     ORDER BY LENGTH(name) ASC
     LIMIT ${CANDIDATE_POOL}`,
    params
  );

  let rows = res.rows;
  if (rows.length < 15) {
    const relaxed = buildCoreTokenOrWhere("name", tokens, params.length + 1);
    if (relaxed) {
      const relaxedRes = await query<CatalogRow>(
        `SELECT id, name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
                track_mode, grams_per_item, item_label
         FROM ingredient_catalog
         WHERE ${relaxed.whereSql}
         ORDER BY LENGTH(name) ASC
         LIMIT ${CANDIDATE_POOL}`,
        [...params, ...relaxed.params]
      );
      const seen = new Set(rows.map((r) => r.id));
      for (const row of relaxedRes.rows) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          rows.push(row);
        }
      }
    }
  }

  const scored = rows
    .map((row) => ({
      row,
      score: scoreFoodRegisterName(row.name, tokens, phrase),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.row.name.length - b.row.name.length);

  const results: UnifiedFoodSearchHit[] = [];
  for (const entry of scored) {
    results.push(rowToHit(entry.row, entry.score));
    if (results.length >= limit) break;
  }

  return results;
}

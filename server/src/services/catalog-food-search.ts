import { query } from "../db.js";
import { reconcileStoredServing } from "../lib/item-serving.js";
import { scoreFoodRegisterName } from "../lib/food-search-ranking.js";
import { normalizeSearchTokens } from "./open-food-facts.js";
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

function rowToHit(row: CatalogRow, score: number): UnifiedFoodSearchHit {
  const serving = reconcileStoredServing({
    name: row.name,
    trackMode: row.track_mode === "items" ? "items" : "grams",
    gramsPerItem: row.grams_per_item != null ? Number(row.grams_per_item) : null,
    itemLabel: row.item_label,
  });
  const trackMode = serving.trackMode;
  const gramsPerItem = serving.gramsPerItem;
  const itemLabel = serving.itemLabel;
  const hit: UnifiedFoodSearchHit = {
    source: "catalog",
    id: row.id,
    name: row.name,
    category: "Your foods",
    kcalPer100g: Number(row.kcal_per_100g),
    proteinPer100g: Number(row.protein_per_100g),
    carbsPer100g: Number(row.carbs_per_100g),
    fatPer100g: Number(row.fat_per_100g),
    trackMode,
    gramsPerItem,
    itemLabel,
    matchScore: score,
  };
  if (trackMode === "items" && gramsPerItem != null && gramsPerItem > 0) {
    const factor = gramsPerItem / 100;
    return {
      ...hit,
      kcalPerItem: Math.round(hit.kcalPer100g * factor * 10) / 10,
      proteinPerItem: Math.round(hit.proteinPer100g * factor * 10) / 10,
      carbsPerItem: Math.round(hit.carbsPer100g * factor * 10) / 10,
      fatPerItem: Math.round(hit.fatPer100g * factor * 10) / 10,
    };
  }
  return hit;
}

export async function searchIngredientCatalog(
  searchQuery: string,
  limit = 5
): Promise<UnifiedFoodSearchHit[]> {
  const q = searchQuery.trim();
  if (q.length < 2) return [];

  const tokens = normalizeSearchTokens(q);
  if (tokens.length === 0) return [];

  const phrase = tokens.join(" ");
  const pattern = `%${tokens.join("%")}%`;

  const res = await query<CatalogRow>(
    `SELECT id, name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
            track_mode, grams_per_item, item_label
     FROM ingredient_catalog
     WHERE LOWER(name) LIKE $1
     ORDER BY name ASC
     LIMIT 80`,
    [pattern]
  );

  const scored = res.rows
    .map((row) => ({
      row,
      score: scoreFoodRegisterName(row.name, tokens, phrase),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const seen = new Set<number>();
  const results: UnifiedFoodSearchHit[] = [];
  for (const entry of scored) {
    if (seen.has(entry.row.id)) continue;
    seen.add(entry.row.id);
    results.push(rowToHit(entry.row, entry.score));
    if (results.length >= limit) break;
  }

  return results;
}

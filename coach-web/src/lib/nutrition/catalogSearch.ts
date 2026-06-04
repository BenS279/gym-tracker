import type { IngredientCatalogItem } from "./mealMacros";

/** Client-side food search over a loaded catalog (coach portal fallback). */
export function searchLocalCatalog(
  catalog: IngredientCatalogItem[],
  query: string,
  limit = 50
): IngredientCatalogItem[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const scored = catalog
    .map((item) => {
      const name = String(item.name ?? "").toLowerCase();
      const match = tokens.every((t) => name.includes(t));
      if (!match) return null;
      let score = 0;
      for (const t of tokens) {
        if (name.startsWith(t)) score += 4;
        else if (name.split(/\s+/).some((w) => w.startsWith(t))) score += 2;
        else score += 1;
      }
      return { item, score };
    })
    .filter((row): row is { item: IngredientCatalogItem; score: number } => row != null);

  scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  return scored.slice(0, limit).map((row) => row.item);
}

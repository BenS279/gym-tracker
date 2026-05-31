import {
  searchIngredientCatalog,
  type CatalogSearchContext,
  type UnifiedFoodSearchHit as CatalogHit,
} from "./catalog-food-search.js";

export type { CatalogSearchContext };

export type { CatalogHit };

export type UnifiedFoodSearchHit = CatalogHit;

export interface UnifiedFoodSearchResponse {
  results: UnifiedFoodSearchHit[];
  stage: "catalog" | "none";
}

const MAX_CATALOG_RESULTS = 50;

/** Search only the app's own food database (ingredient_catalog). */
export async function searchUnifiedFoods(
  query: string,
  ctx: CatalogSearchContext
): Promise<UnifiedFoodSearchResponse> {
  const q = query.trim();
  if (q.length < 2) {
    return { results: [], stage: "none" };
  }

  const catalog = await searchIngredientCatalog(q, MAX_CATALOG_RESULTS, ctx);
  return {
    results: catalog,
    stage: catalog.length > 0 ? "catalog" : "none",
  };
}

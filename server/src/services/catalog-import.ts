import { ensureIngredientCatalogFoodCode } from "../lib/ensure-catalog-schema.js";
import { reconcileStoredServing } from "../lib/item-serving.js";
import { query } from "../db.js";
import {
  foodRegisterResultFromOff,
  getLocalFoodRegisterItem,
  upsertLocalFoodRegisterFromOff,
  type FoodRegisterSearchResult,
} from "./local-food-register.js";
import { fetchOpenFoodFactsProduct } from "./open-food-facts.js";

export interface CatalogIngredient {
  id: number;
  name: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string | null;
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

const SELECT_SQL = `SELECT id, name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
  track_mode, grams_per_item, item_label`;

function normalizeRow(row: CatalogRow): CatalogIngredient {
  const serving = reconcileStoredServing({
    name: row.name,
    trackMode: row.track_mode === "items" ? "items" : "grams",
    gramsPerItem: row.grams_per_item != null ? Number(row.grams_per_item) : null,
    itemLabel: row.item_label,
  });
  if (serving.trackMode !== "items") {
    return {
      id: row.id,
      name: row.name,
      kcalPer100g: Number(row.kcal_per_100g),
      proteinPer100g: Number(row.protein_per_100g),
      carbsPer100g: Number(row.carbs_per_100g),
      fatPer100g: Number(row.fat_per_100g),
      trackMode: "grams",
      gramsPerItem: null,
      itemLabel: null,
    };
  }
  return {
    id: row.id,
    name: row.name,
    kcalPer100g: Number(row.kcal_per_100g),
    proteinPer100g: Number(row.protein_per_100g),
    carbsPer100g: Number(row.carbs_per_100g),
    fatPer100g: Number(row.fat_per_100g),
    trackMode: "items",
    gramsPerItem: serving.gramsPerItem,
    itemLabel: serving.itemLabel,
  };
}

async function fetchById(id: number): Promise<CatalogIngredient | null> {
  const res = await query<CatalogRow>(`${SELECT_SQL} FROM ingredient_catalog WHERE id = $1 LIMIT 1`, [
    id,
  ]);
  return res.rows[0] ? normalizeRow(res.rows[0]) : null;
}

async function fetchByFoodCode(foodCode: string): Promise<CatalogIngredient | null> {
  try {
    const res = await query<CatalogRow>(
      `${SELECT_SQL} FROM ingredient_catalog WHERE food_code = $1 LIMIT 1`,
      [foodCode]
    );
    return res.rows[0] ? normalizeRow(res.rows[0]) : null;
  } catch {
    return null;
  }
}

async function fetchByName(name: string): Promise<CatalogIngredient | null> {
  const res = await query<CatalogRow>(
    `${SELECT_SQL} FROM ingredient_catalog WHERE LOWER(name) = LOWER($1) LIMIT 1`,
    [name.slice(0, 120)]
  );
  return res.rows[0] ? normalizeRow(res.rows[0]) : null;
}

function servingFromRegister(item: FoodRegisterSearchResult) {
  const reconciled = reconcileStoredServing({
    name: item.name,
    trackMode: item.trackMode === "items" ? "items" : "grams",
    gramsPerItem: item.gramsPerItem ?? null,
    itemLabel: item.itemLabel,
  });
  if (reconciled.trackMode !== "items") {
    return { trackMode: "grams" as const, gramsPerItem: null, itemLabel: null };
  }
  return {
    trackMode: "items" as const,
    gramsPerItem: reconciled.gramsPerItem,
    itemLabel: (reconciled.itemLabel || "item").slice(0, 40),
  };
}

async function applyServingToCatalog(
  id: number,
  serving: { trackMode: "grams" | "items"; gramsPerItem: number | null; itemLabel: string | null },
  macros: {
    kcalPer100g: number;
    proteinPer100g: number;
    carbsPer100g: number;
    fatPer100g: number;
  },
  foodCode?: string
): Promise<CatalogIngredient | null> {
  await query(
    `UPDATE ingredient_catalog SET
       kcal_per_100g = $2, protein_per_100g = $3, carbs_per_100g = $4, fat_per_100g = $5,
       track_mode = $6, grams_per_item = $7, item_label = $8,
       food_code = COALESCE($9, food_code)
     WHERE id = $1`,
    [
      id,
      macros.kcalPer100g,
      macros.proteinPer100g,
      macros.carbsPer100g,
      macros.fatPer100g,
      serving.trackMode,
      serving.gramsPerItem,
      serving.itemLabel,
      foodCode ?? null,
    ]
  );
  return fetchById(id);
}

async function resolveRegisterItem(foodCode: string): Promise<FoodRegisterSearchResult | null> {
  const code = foodCode.trim();
  if (!code) return null;
  if (code.startsWith("off:")) {
    const product = await fetchOpenFoodFactsProduct(code.slice(4));
    if (!product) return null;
    await upsertLocalFoodRegisterFromOff(product);
    return foodRegisterResultFromOff(product);
  }
  return getLocalFoodRegisterItem(code);
}

export async function importFoodToCatalog(
  foodCode: string
): Promise<{ ingredient: CatalogIngredient; created: boolean }> {
  await ensureIngredientCatalogFoodCode();

  const code = String(foodCode || "").trim();
  if (!code) throw new Error("foodCode is required.");

  const item = await resolveRegisterItem(code);
  if (!item) throw new Error("Product not found.");

  const serving = servingFromRegister(item);
  const macros = {
    kcalPer100g: item.kcalPer100g,
    proteinPer100g: item.proteinPer100g,
    carbsPer100g: item.carbsPer100g,
    fatPer100g: item.fatPer100g,
  };

  const existingByCode = await fetchByFoodCode(code);
  if (existingByCode) {
    const updated = await applyServingToCatalog(existingByCode.id, serving, macros, code);
    return { ingredient: updated ?? existingByCode, created: false };
  }

  const existingByName = await fetchByName(item.name);
  if (existingByName) {
    const updated = await applyServingToCatalog(
      existingByName.id,
      serving,
      macros,
      code
    );
    return { ingredient: updated ?? existingByName, created: false };
  }

  const res = await query<{ id: number }>(
    `INSERT INTO ingredient_catalog (
       name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
       track_mode, grams_per_item, item_label, food_code
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id`,
    [
      item.name.slice(0, 120),
      macros.kcalPer100g,
      macros.proteinPer100g,
      macros.carbsPer100g,
      macros.fatPer100g,
      serving.trackMode,
      serving.gramsPerItem,
      serving.itemLabel,
      code,
    ]
  );

  const id = res.rows[0]?.id;
  if (id == null) throw new Error("Could not add food to the database.");
  const ingredient = await fetchById(id);
  if (!ingredient) throw new Error("Could not load added food.");
  return { ingredient, created: true };
}

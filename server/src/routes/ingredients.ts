import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { reconcileStoredServing } from "../lib/item-serving.js";
import { jsonError, parseJsonBody } from "../lib/http.js";
import { importFoodToCatalog } from "../services/catalog-import.js";
import { searchUnifiedFoods } from "../services/unified-food-search.js";
import { mealPlanUsesIngredient } from "../lib/meal-plan-content.js";

interface IngredientRow {
  id: number;
  name: string;
  kcalPer100g: string;
  proteinPer100g: string;
  carbsPer100g: string;
  fatPer100g: string;
  trackMode: string;
  gramsPerItem: string | null;
  itemLabel: string | null;
}

const SELECT_SQL = `SELECT id, name, kcal_per_100g AS "kcalPer100g", protein_per_100g AS "proteinPer100g",
  carbs_per_100g AS "carbsPer100g", fat_per_100g AS "fatPer100g",
  track_mode AS "trackMode", grams_per_item AS "gramsPerItem", item_label AS "itemLabel"`;

function normalizeIngredientRow(row: IngredientRow) {
  const base = {
    id: row.id,
    name: row.name,
    kcalPer100g: Number(row.kcalPer100g),
    proteinPer100g: Number(row.proteinPer100g),
    carbsPer100g: Number(row.carbsPer100g),
    fatPer100g: Number(row.fatPer100g),
  };
  const serving = reconcileStoredServing({
    name: row.name,
    trackMode: row.trackMode === "items" ? "items" : "grams",
    gramsPerItem: row.gramsPerItem != null ? Number(row.gramsPerItem) : null,
    itemLabel: row.itemLabel,
  });
  if (serving.trackMode !== "items") {
    return { ...base, trackMode: "grams" as const, gramsPerItem: null, itemLabel: null };
  }
  return {
    ...base,
    trackMode: "items" as const,
    gramsPerItem: serving.gramsPerItem,
    itemLabel: serving.itemLabel ?? "item",
  };
}

function macroValue(body: Record<string, unknown>, key: string): number {
  if (body[key] == null || (typeof body[key] !== "number" && typeof body[key] !== "string")) {
    jsonError(400, `Invalid ${key}. Must be a number >= 0.`);
  }
  const n = Number(body[key]);
  if (!Number.isFinite(n) || n < 0) {
    jsonError(400, `Invalid ${key}. Must be >= 0.`);
  }
  return n;
}

function mapServingFields(body: Record<string, unknown>) {
  const name = String(body.name ?? "").trim();
  const trackMode = body.trackMode === "items" ? "items" : "grams";
  if (trackMode !== "items") {
    return { trackMode: "grams" as const, gramsPerItem: null, itemLabel: null };
  }
  const rawGrams =
    body.gramsPerItem != null && !Number.isNaN(Number(body.gramsPerItem))
      ? Number(body.gramsPerItem)
      : null;
  const gramsPerItem = rawGrams != null && rawGrams > 0 ? rawGrams : null;
  let itemLabel = body.itemLabel != null ? String(body.itemLabel).trim() : "";
  if (!itemLabel) itemLabel = "item";

  const reconciled = reconcileStoredServing({
    name,
    trackMode: "items",
    gramsPerItem,
    itemLabel,
  });
  if (reconciled.trackMode !== "items" || reconciled.gramsPerItem == null) {
    jsonError(400, "Could not resolve item serving for this food. Try a clearer name or use grams mode.");
  }
  return {
    trackMode: "items" as const,
    gramsPerItem: reconciled.gramsPerItem,
    itemLabel: reconciled.itemLabel ?? "item",
  };
}

function sanitizeFoodPayload(body: Record<string, unknown>, requireId: boolean) {
  const id = body.id != null ? Math.trunc(Number(body.id)) : 0;
  if (requireId && id <= 0) {
    jsonError(400, "Valid food id is required.");
  }
  const name = String(body.name ?? "").trim();
  if (!name) {
    jsonError(400, "Food name is required.");
  }
  const serving = mapServingFields(body);
  return {
    id,
    name: name.slice(0, 120),
    kcalPer100g: macroValue(body, "kcalPer100g"),
    proteinPer100g: macroValue(body, "proteinPer100g"),
    carbsPer100g: macroValue(body, "carbsPer100g"),
    fatPer100g: macroValue(body, "fatPer100g"),
    ...serving,
  };
}

async function fetchIngredients() {
  const res = await query<IngredientRow>(
    `${SELECT_SQL} FROM ingredient_catalog ORDER BY name ASC`
  );
  return res.rows.map(normalizeIngredientRow);
}

async function fetchIngredientById(id: number) {
  const res = await query<IngredientRow>(
    `${SELECT_SQL} FROM ingredient_catalog WHERE id = $1 LIMIT 1`,
    [id]
  );
  return res.rows[0] ? normalizeIngredientRow(res.rows[0]) : null;
}

async function ingredientUsedInMeals(ingredientId: number, userId: string): Promise<boolean> {
  for (const table of ["training_day_meals", "rest_day_meals"] as const) {
    const res = await query<{ meals_json: unknown }>(
      `SELECT meals_json FROM ${table} WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    if (mealPlanUsesIngredient(res.rows[0]?.meals_json, ingredientId)) {
      return true;
    }
  }
  return false;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

export const ingredientsRoutes = new Hono();

ingredientsRoutes.get("/", async (c) => {
  try {
    const tableCheck = await query<{ c: string }>(
      `SELECT COUNT(*) AS c FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = 'ingredient_catalog'`
    );
    if (Number(tableCheck.rows[0]?.c) === 0) {
      return c.json(
        {
          error: "Table ingredient_catalog is missing.",
          hint: "Run postgres/schema.sql or docker compose up -d postgres.",
        },
        500
      );
    }
    return c.json({ ingredients: await fetchIngredients() });
  } catch (err) {
    return c.json(
      { error: "Could not load ingredients.", detail: dbErrorMessage(err) },
      500
    );
  }
});

ingredientsRoutes.post("/", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const food = sanitizeFoodPayload(body, false);
    const res = await query<{ id: number }>(
      `INSERT INTO ingredient_catalog (
         name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
         track_mode, grams_per_item, item_label
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        food.name,
        food.kcalPer100g,
        food.proteinPer100g,
        food.carbsPer100g,
        food.fatPer100g,
        food.trackMode,
        food.gramsPerItem,
        food.itemLabel,
      ]
    );
    const id = res.rows[0]?.id;
    const ingredient = id != null ? await fetchIngredientById(id) : null;
    return c.json({ ingredient }, 201);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    if (isUniqueViolation(err)) {
      return c.json({ error: "That food name already exists in the database." }, 409);
    }
    return c.json({ error: "Could not add food.", detail: dbErrorMessage(err) }, 500);
  }
});

ingredientsRoutes.put("/", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const id = body.id != null ? Math.trunc(Number(body.id)) : 0;
    if (id <= 0) {
      return c.json({ error: "Valid food id is required." }, 400);
    }
    const existing = await fetchIngredientById(id);
    if (!existing) {
      return c.json({ error: "Food not found." }, 404);
    }
    const food = sanitizeFoodPayload(body, true);
    await query(
      `UPDATE ingredient_catalog SET
         name = $2, kcal_per_100g = $3, protein_per_100g = $4, carbs_per_100g = $5,
         fat_per_100g = $6, track_mode = $7, grams_per_item = $8, item_label = $9
       WHERE id = $1`,
      [
        food.id,
        food.name,
        food.kcalPer100g,
        food.proteinPer100g,
        food.carbsPer100g,
        food.fatPer100g,
        food.trackMode,
        food.gramsPerItem,
        food.itemLabel,
      ]
    );
    const ingredient = await fetchIngredientById(food.id);
    return c.json({ ingredient });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    if (isUniqueViolation(err)) {
      return c.json({ error: "That food name already exists in the database." }, 409);
    }
    return c.json({ error: "Could not update food.", detail: dbErrorMessage(err) }, 500);
  }
});

ingredientsRoutes.get("/search", async (c) => {
  try {
    const q = String(c.req.query("q") || "").trim();
    if (q.length < 2) {
      return c.json({ results: [], stage: "none" as const });
    }
    const extended =
      c.req.query("extended") === "1" ||
      c.req.query("online") === "1" ||
      c.req.query("extended") === "true";
    return c.json(await searchUnifiedFoods(q, { extended }));
  } catch (err) {
    return c.json(
      { error: "Could not search foods.", detail: dbErrorMessage(err) },
      500
    );
  }
});

ingredientsRoutes.post("/import", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const foodCode = String(body.foodCode ?? body.food_code ?? "").trim();
    if (!foodCode) {
      return c.json({ error: "foodCode is required." }, 400);
    }
    const result = await importFoodToCatalog(foodCode);
    return c.json(result, result.created ? 201 : 200);
  } catch (err) {
    if (err instanceof Error && err.message === "Product not found.") {
      return c.json({ error: err.message }, 404);
    }
    if (isUniqueViolation(err)) {
      return c.json({ error: "That food name already exists in the database." }, 409);
    }
    return c.json(
      { error: err instanceof Error ? err.message : "Could not import food.", detail: dbErrorMessage(err) },
      500
    );
  }
});

ingredientsRoutes.delete("/", async (c) => {
  try {
    let body: Record<string, unknown> = {};
    try {
      body = await parseJsonBody(c);
    } catch {
      body = {};
    }
    let id = body.id != null ? Math.trunc(Number(body.id)) : 0;
    if (id <= 0) {
      id = Math.trunc(Number(c.req.query("id") || 0));
    }
    if (id <= 0) {
      return c.json({ error: "Valid food id is required." }, 400);
    }
    const existing = await fetchIngredientById(id);
    if (!existing) {
      return c.json({ error: "Food not found." }, 404);
    }
    if (await ingredientUsedInMeals(id, getAuthUserId(c))) {
      return c.json(
        {
          error: "This food is used in a meal plan. Remove it from your meals before deleting.",
        },
        409
      );
    }
    await query("DELETE FROM ingredient_catalog WHERE id = $1", [id]);
    return c.json({ ok: true, id });
  } catch (err) {
    return c.json({ error: "Could not delete food.", detail: dbErrorMessage(err) }, 500);
  }
});

ingredientsRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

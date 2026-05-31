import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { query } from "../../db.js";
import { ingredientFromCatalogRow } from "../../lib/catalog-ingredient.js";
import { ingredientUsedInAnyMealPlan } from "../../lib/ingredient-usage.js";
import { jsonError, parseJsonBody } from "../../lib/http.js";
import { resolveServingAtSave } from "../../lib/serving-at-save.js";
import { getAdminId } from "../../middleware/admin-auth.js";
import { recordAdminAudit } from "../../services/admin-audit.js";
import { importFoodToCatalog } from "../../services/catalog-import.js";
import { searchUnifiedFoods } from "../../services/unified-food-search.js";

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

function sanitizeFoodPayload(body: Record<string, unknown>, requireId: boolean) {
  const id = body.id != null ? Math.trunc(Number(body.id)) : 0;
  if (requireId && id <= 0) {
    jsonError(400, "Valid food id is required.");
  }
  const name = String(body.name ?? "").trim();
  if (!name) {
    jsonError(400, "Food name is required.");
  }
  const trackMode = body.trackMode === "items" ? "items" : "grams";
  const rawGrams =
    body.gramsPerItem != null && !Number.isNaN(Number(body.gramsPerItem))
      ? Number(body.gramsPerItem)
      : null;
  const itemLabel = body.itemLabel != null ? String(body.itemLabel).trim() : null;
  const serving = resolveServingAtSave({
    name,
    trackMode,
    gramsPerItem: rawGrams != null && rawGrams > 0 ? rawGrams : null,
    itemLabel,
  });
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

async function fetchIngredientById(id: number) {
  const res = await query<IngredientRow>(
    `${SELECT_SQL} FROM ingredient_catalog WHERE id = $1 LIMIT 1`,
    [id]
  );
  return res.rows[0] ? ingredientFromCatalogRow(res.rows[0]) : null;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

export const adminIngredientsRoutes = new Hono();

adminIngredientsRoutes.get("/", async (c) => {
  try {
    const res = await query<IngredientRow>(
      `${SELECT_SQL} FROM ingredient_catalog ORDER BY name ASC`
    );
    return c.json({ ingredients: res.rows.map(ingredientFromCatalogRow) });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminIngredientsRoutes.get("/search", async (c) => {
  try {
    const q = String(c.req.query("q") || "").trim();
    if (q.length < 2) {
      return c.json({ results: [], stage: "none" as const });
    }
    const extended = c.req.query("extended") === "1";
    return c.json(await searchUnifiedFoods(q, { extended }));
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminIngredientsRoutes.post("/", async (c) => {
  const adminId = getAdminId(c);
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
    if (id) {
      await recordAdminAudit(adminId, "food.create", {
        targetType: "ingredient",
        targetId: String(id),
        metadata: { name: food.name },
      });
    }
    return c.json({ ingredient }, 201);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    if (isUniqueViolation(err)) {
      return c.json({ error: "That food name already exists in the database." }, 409);
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminIngredientsRoutes.put("/:id", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = Math.trunc(Number(c.req.param("id")));
    if (id <= 0) {
      return c.json({ error: "Valid food id is required." }, 400);
    }
    const existing = await fetchIngredientById(id);
    if (!existing) {
      return c.json({ error: "Food not found." }, 404);
    }
    const body = await parseJsonBody(c);
    const food = sanitizeFoodPayload({ ...body, id }, true);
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
    await recordAdminAudit(adminId, "food.update", {
      targetType: "ingredient",
      targetId: String(id),
      metadata: { name: food.name },
    });
    return c.json({ ingredient });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    if (isUniqueViolation(err)) {
      return c.json({ error: "That food name already exists in the database." }, 409);
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminIngredientsRoutes.post("/import", async (c) => {
  const adminId = getAdminId(c);
  try {
    const body = await parseJsonBody(c);
    const foodCode = String(body.foodCode ?? body.food_code ?? "").trim();
    if (!foodCode) {
      return c.json({ error: "foodCode is required." }, 400);
    }
    const result = await importFoodToCatalog(foodCode);
    await recordAdminAudit(adminId, "food.import", {
      targetType: "ingredient",
      targetId: result.ingredient?.id != null ? String(result.ingredient.id) : undefined,
      metadata: { foodCode },
    });
    return c.json(result, result.created ? 201 : 200);
  } catch (err) {
    if (err instanceof Error && err.message === "Product not found.") {
      return c.json({ error: err.message }, 404);
    }
    if (isUniqueViolation(err)) {
      return c.json({ error: "That food name already exists in the database." }, 409);
    }
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminIngredientsRoutes.delete("/:id", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = Math.trunc(Number(c.req.param("id")));
    if (id <= 0) {
      return c.json({ error: "Valid food id is required." }, 400);
    }
    const existing = await fetchIngredientById(id);
    if (!existing) {
      return c.json({ error: "Food not found." }, 404);
    }
    if (await ingredientUsedInAnyMealPlan(id)) {
      return c.json(
        {
          error: "This food is used in a meal plan. Remove it from all meals before deleting.",
        },
        409
      );
    }
    await query("DELETE FROM ingredient_catalog WHERE id = $1", [id]);
    await recordAdminAudit(adminId, "food.delete", {
      targetType: "ingredient",
      targetId: String(id),
      metadata: { name: existing.name },
    });
    return c.json({ ok: true, id });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

import { Hono } from "hono";
import type { Context } from "hono";
import { dbErrorMessage } from "../../config.js";
import { catalogVisibilityClause } from "../../lib/catalog-visibility.js";
import { ingredientFromCatalogRow } from "../../lib/catalog-ingredient.js";
import { parseJsonBody } from "../../lib/http.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { query } from "../../db.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";
import {
  isUniqueViolation as submissionUniqueViolation,
  submitIngredientForApproval,
} from "../../services/ingredient-submissions.js";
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

/** Coaches editing client meals need the full approved catalog (not member-filtered search). */
const COACH_CATALOG_SEARCH_CTX = { isAdmin: true } as const;

async function fetchIngredientsForUser(userId: string, isAdmin: boolean) {
  if (isAdmin) {
    const res = await query<IngredientRow>(
      `${SELECT_SQL} FROM ingredient_catalog ORDER BY name ASC`
    );
    return res.rows.map(ingredientFromCatalogRow);
  }
  const res = await query<IngredientRow>(
    `${SELECT_SQL} FROM ingredient_catalog
     WHERE ${catalogVisibilityClause("", 1)}
     ORDER BY name ASC`,
    [userId]
  );
  return res.rows.map(ingredientFromCatalogRow);
}

export async function handleClientIngredientSubmit(c: Context) {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const body = await parseJsonBody(c);
    const result = await submitIngredientForApproval(clientId, body);
    return c.json(result, 201);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    if (submissionUniqueViolation(err)) {
      return c.json({ error: "A submission with this name already exists." }, 409);
    }
    return c.json(
      {
        error: err instanceof Error ? err.message : "Could not submit food.",
        detail: dbErrorMessage(err),
      },
      400
    );
  }
}

export async function handleClientIngredientSearch(c: Context) {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const q = String(c.req.query("q") || "").trim();
    if (q.length < 2) {
      return c.json({ results: [], stage: "none" as const });
    }
    return c.json(
      await searchUnifiedFoods(q, {
        userId: clientId,
        ...COACH_CATALOG_SEARCH_CTX,
      })
    );
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
}

export const clientIngredientsRoutes = new Hono();

clientIngredientsRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const ingredients = await fetchIngredientsForUser(clientId, true);
    return c.json({ ingredients });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});


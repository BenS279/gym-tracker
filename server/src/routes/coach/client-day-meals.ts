import { Hono } from "hono";
import type { Context } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getDevDateHeader, jsonError, parseJsonBody } from "../../lib/http.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";
import { getDayMeals, postDayMeals } from "../../services/day-meals-crud.js";
import type { UserJsonTable } from "../../lib/upsert.js";

export function createClientDayMealsRoutes(
  table: Extract<UserJsonTable, "training_day_meals" | "rest_day_meals">
): Hono {
  const routes = new Hono();

  async function resolveClient(c: Context) {
    const coachId = getCoachUserId(c);
    const isAdmin = getCoachRole(c) === "admin";
    const clientId = c.req.param("clientId");
    if (!clientId) jsonError(400, "clientId is required.");
    await assertCoachCanAccessClient(coachId, clientId, isAdmin);
    return { clientId, isAdmin };
  }

  routes.get("/", async (c) => {
    try {
      const { clientId } = await resolveClient(c);
      const payload = await getDayMeals(clientId, table);
      return c.json(payload);
    } catch (err) {
      if (err instanceof Error && err.name === "HTTPException") throw err;
      return c.json({ error: dbErrorMessage(err) }, 500);
    }
  });

  routes.post("/", async (c) => {
    try {
      const { clientId } = await resolveClient(c);
      const body = await parseJsonBody(c);
      const payload = await postDayMeals(clientId, table, body, {
        bypassCatalogChecks: false,
        devDateHeader: getDevDateHeader(c),
      });
      return c.json(payload);
    } catch (err) {
      if (err instanceof Error && err.name === "HTTPException") throw err;
      return c.json({ error: dbErrorMessage(err) }, 500);
    }
  });

  routes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));
  return routes;
}

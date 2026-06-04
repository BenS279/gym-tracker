import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";
import { searchExerciseCatalog } from "../../services/exercise-catalog-search.js";

export const clientExercisesRoutes = new Hono();

clientExercisesRoutes.get("/search", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, isAdmin);
    const q = String(c.req.query("q") || "").trim();
    if (q.length < 2) {
      return c.json({ results: [], stage: "none" as const });
    }
    const results = await searchExerciseCatalog(q, 30, {
      userId: clientId,
      isAdmin,
    });
    return c.json({ results, stage: results.length ? ("catalog" as const) : ("none" as const) });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

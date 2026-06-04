import { Hono } from "hono";
import type { Context } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody } from "../../lib/http.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";
import { searchExerciseCatalog } from "../../services/exercise-catalog-search.js";
import {
  isUniqueViolation as submissionUniqueViolation,
  submitExerciseForApproval,
} from "../../services/exercise-submissions.js";

export const clientExercisesRoutes = new Hono();

export async function handleClientExerciseSubmit(c: Context) {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const body = await parseJsonBody(c);
    const result = await submitExerciseForApproval(clientId, body);
    return c.json(result, 201);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    if (submissionUniqueViolation(err)) {
      return c.json({ error: "A submission with this name already exists." }, 409);
    }
    return c.json(
      {
        error: err instanceof Error ? err.message : "Could not submit exercise.",
        detail: dbErrorMessage(err),
      },
      400
    );
  }
}

clientExercisesRoutes.post("/submit", handleClientExerciseSubmit);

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
      isAdmin: false,
    });
    return c.json({ results, stage: results.length ? ("catalog" as const) : ("none" as const) });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

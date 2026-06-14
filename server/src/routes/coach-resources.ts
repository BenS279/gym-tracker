import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { rethrowHttpException } from "../lib/http.js";
import { listClientCoachResources } from "../services/coach-resources.js";

export const coachResourcesRoutes = new Hono();

coachResourcesRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    return c.json(await listClientCoachResources(userId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachResourcesRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

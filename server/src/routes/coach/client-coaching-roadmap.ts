import { Hono } from "hono";
import type { Context } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getDevDateHeader, jsonError, parseJsonBody } from "../../lib/http.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";
import {
  getRoadmapForUser,
  saveRoadmapForUser,
} from "../../services/coaching-roadmap-crud.js";

export const clientCoachingRoadmapRoutes = new Hono();

async function resolveClient(c: Context) {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) jsonError(400, "clientId is required.");
  await assertCoachCanAccessClient(coachId, clientId, isAdmin);
  return { clientId };
}

clientCoachingRoadmapRoutes.get("/", async (c) => {
  try {
    const { clientId } = await resolveClient(c);
    const payload = await getRoadmapForUser(clientId);
    return c.json(payload);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientCoachingRoadmapRoutes.post("/", async (c) => {
  try {
    const { clientId } = await resolveClient(c);
    const body = await parseJsonBody(c);
    void getDevDateHeader(c);
    const payload = await saveRoadmapForUser(clientId, body);
    return c.json(payload);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientCoachingRoadmapRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

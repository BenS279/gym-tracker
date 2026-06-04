import { Hono } from "hono";
import type { Context } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getDevDateHeader, jsonError, parseJsonBody } from "../../lib/http.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";
import {
  deleteProgram,
  getProgramsPayload,
  postProgramForUser,
} from "../../services/workout-program-crud.js";

export const clientWorkoutProgramsRoutes = new Hono();

async function resolveClient(c: Context) {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) jsonError(400, "clientId is required.");
  await assertCoachCanAccessClient(coachId, clientId, isAdmin);
  return { clientId, isAdmin };
}

clientWorkoutProgramsRoutes.get("/", async (c) => {
  try {
    const { clientId } = await resolveClient(c);
    const programId = Math.trunc(Number(c.req.query("id") || 0));
    const dayId = Math.trunc(Number(c.req.query("dayId") || 0));
    const payload = await getProgramsPayload(clientId, {
      programId: programId > 0 ? programId : undefined,
      dayId: dayId > 0 ? dayId : undefined,
    });
    return c.json(payload);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientWorkoutProgramsRoutes.post("/", async (c) => {
  try {
    const { clientId } = await resolveClient(c);
    const body = await parseJsonBody(c);
    const payload = await postProgramForUser(clientId, body, {
      bypassCatalogChecks: false,
      devDateHeader: getDevDateHeader(c),
    });
    return c.json(payload);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientWorkoutProgramsRoutes.delete("/", async (c) => {
  try {
    const { clientId } = await resolveClient(c);
    const id = Math.trunc(Number(c.req.query("id") || 0));
    if (id <= 0) jsonError(400, "Program id is required.");
    await deleteProgram(clientId, id);
    return c.json({ ok: true, id });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientWorkoutProgramsRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

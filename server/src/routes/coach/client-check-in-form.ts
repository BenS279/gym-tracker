import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { assertCoachCanAccessClient } from "../../services/coaching-access.js";
import { getCheckInForm, saveCheckInForm } from "../../services/check-in-form.js";

export const clientCheckInFormRoutes = new Hono();

clientCheckInFormRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    return c.json(await getCheckInForm(clientId));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientCheckInFormRoutes.post("/", async (c) => {
  const coachId = getCoachUserId(c);
  const coachIsAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  if (!clientId) {
    return c.json({ error: "clientId is required." }, 400);
  }

  try {
    await assertCoachCanAccessClient(coachId, clientId, coachIsAdmin);
    const body = await parseJsonBody(c);
    return c.json(await saveCheckInForm(clientId, body));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

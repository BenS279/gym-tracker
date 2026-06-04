import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { query } from "../../db.js";
import { coachClientsTableExists } from "../../lib/db-schema.js";
import { jsonError, parseJsonBody } from "../../lib/http.js";
import { coachPortalAuthMiddleware, getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import {
  assertCoachCanAccessClient,
  fetchMemberCoachingStatus,
} from "../../services/coaching-access.js";

export const coachRoutes = new Hono();

coachRoutes.use("*", coachPortalAuthMiddleware);

coachRoutes.get("/clients/:clientId/plan-control", async (c) => {
  const coachId = getCoachUserId(c);
  const clientId = c.req.param("clientId");
  const isAdmin = getCoachRole(c) === "admin";

  try {
    await assertCoachCanAccessClient(coachId, clientId, isAdmin);
    const coaching = await fetchMemberCoachingStatus(clientId);
    return c.json({
      clientId,
      coachManagesPlans: coaching.isCoached && coaching.coachManagesPlans,
      isCoached: coaching.isCoached,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachRoutes.patch("/clients/:clientId/plan-control", async (c) => {
  const coachId = getCoachUserId(c);
  const clientId = c.req.param("clientId");
  const isAdmin = getCoachRole(c) === "admin";

  try {
    if (!(await coachClientsTableExists())) {
      jsonError(503, "Coaching is not set up yet. Run database migrations.");
    }

    await assertCoachCanAccessClient(coachId, clientId, isAdmin);

    const body = await parseJsonBody(c);
    if (typeof body.coachManagesPlans !== "boolean") {
      jsonError(400, "coachManagesPlans (boolean) is required.");
    }

    const manages = body.coachManagesPlans;
    const existing = await query<{ client_id: string }>(
      `SELECT client_id FROM coach_clients WHERE client_id = $1 LIMIT 1`,
      [clientId]
    );

    if (!existing.rows[0]) {
      if (!manages) {
        return c.json({ clientId, coachManagesPlans: false, isCoached: false });
      }
      if (isAdmin) {
        jsonError(400, "Assign this client to a coach before enabling coach-managed plans.");
      }
      await query(
        `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
         VALUES ($1, $2, 'active', TRUE)`,
        [coachId, clientId]
      );
      return c.json({ clientId, coachManagesPlans: true, isCoached: true });
    }

    if (isAdmin) {
      await query(
        `UPDATE coach_clients SET coach_manages_plans = $2 WHERE client_id = $1`,
        [clientId, manages]
      );
    } else {
      const updated = await query(
        `UPDATE coach_clients SET coach_manages_plans = $3
         WHERE client_id = $1 AND coach_id = $2`,
        [clientId, coachId, manages]
      );
      if (updated.rowCount === 0) {
        jsonError(403, "You do not have access to this client.");
      }
    }

    const coaching = await fetchMemberCoachingStatus(clientId);
    return c.json({
      clientId,
      coachManagesPlans: coaching.isCoached && coaching.coachManagesPlans,
      isCoached: coaching.isCoached,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachRoutes.all("*", (c) => c.json({ error: "Not found." }, 404));

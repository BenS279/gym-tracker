import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { coachPortalAuthMiddleware, getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import {
  assertCoachCanAccessClient,
  fetchMemberCoachingStatus,
} from "../../services/coaching-access.js";
import {
  getCoachClient,
  ensureSelfCoachClientLink,
  getSelfCoachClientStatus,
  linkOrCreateCoachClient,
  listCoachClients,
  removeSelfCoachClientLink,
} from "../../services/coach-clients.js";
import { query } from "../../db.js";
import { coachClientsTableExists } from "../../lib/db-schema.js";
import { createClientDayMealsRoutes } from "./client-day-meals.js";
import { clientCoachingRoadmapRoutes } from "./client-coaching-roadmap.js";
import { clientExercisesRoutes } from "./client-exercises.js";
import {
  clientIngredientsRoutes,
  handleClientIngredientSearch,
  handleClientIngredientSubmit,
} from "./client-ingredients.js";
import { clientCardioTargetsRoutes } from "./client-cardio-targets.js";
import { clientSupplementsRoutes } from "./client-supplements.js";
import { clientCheckInFormRoutes } from "./client-check-in-form.js";
import { clientCheckInRemindersRoutes } from "./client-check-in-reminders.js";
import { clientWeeklyCheckInsRoutes } from "./client-weekly-check-ins.js";
import { clientDailyLogRoutes } from "./client-daily-log.js";
import { clientDailyNutritionLogRoutes } from "./client-daily-nutrition-log.js";
import { clientWorkoutProgramsRoutes } from "./client-workout-programs.js";

export const coachClientsRoutes = new Hono();

coachClientsRoutes.use("*", coachPortalAuthMiddleware);

coachClientsRoutes.route("/:clientId/workout-programs", clientWorkoutProgramsRoutes);
coachClientsRoutes.route("/:clientId/exercises", clientExercisesRoutes);
coachClientsRoutes.route("/:clientId/training-day-meals", createClientDayMealsRoutes("training_day_meals"));
coachClientsRoutes.route("/:clientId/rest-day-meals", createClientDayMealsRoutes("rest_day_meals"));
coachClientsRoutes.route("/:clientId/coaching-roadmap", clientCoachingRoadmapRoutes);
coachClientsRoutes.route("/:clientId/daily-log", clientDailyLogRoutes);
coachClientsRoutes.route("/:clientId/daily-nutrition-log", clientDailyNutritionLogRoutes);
coachClientsRoutes.route("/:clientId/cardio-targets", clientCardioTargetsRoutes);
coachClientsRoutes.route("/:clientId/supplements", clientSupplementsRoutes);
coachClientsRoutes.route("/:clientId/check-in-form", clientCheckInFormRoutes);
coachClientsRoutes.route("/:clientId/check-in-reminders", clientCheckInRemindersRoutes);
coachClientsRoutes.route("/:clientId/weekly-check-ins", clientWeeklyCheckInsRoutes);
coachClientsRoutes.get("/:clientId/ingredients/search", handleClientIngredientSearch);
coachClientsRoutes.post("/:clientId/ingredients/submit", handleClientIngredientSubmit);
coachClientsRoutes.route("/:clientId/ingredients", clientIngredientsRoutes);

coachClientsRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  try {
    const status = c.req.query("status");
    const q = String(c.req.query("q") ?? "").trim();
    const attention = c.req.query("attention") === "1";
    const clients = await listCoachClients(coachId, isAdmin, { status, q, attention });
    return c.json({ clients });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachClientsRoutes.post("/", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  if (isAdmin) {
    return c.json(
      {
        error:
          "Open a coach’s dashboard from the admin site to add clients to that coach.",
      },
      403
    );
  }
  try {
    const body = await parseJsonBody(c);
    const result = await linkOrCreateCoachClient(coachId, isAdmin, body);
    return c.json(result, 201);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachClientsRoutes.get("/self", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  if (isAdmin) {
    return c.json({ linked: false, coachManagesPlans: false, client: null });
  }
  try {
    const status = await getSelfCoachClientStatus(coachId);
    return c.json(status);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachClientsRoutes.post("/self", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  if (isAdmin) {
    return c.json({ error: "Admins cannot link themselves as a client." }, 403);
  }
  try {
    const body = await parseJsonBody(c).catch(() => ({}));
    const coachManagesPlans =
      (body as Record<string, unknown>).coachManagesPlans !== false;
    const client = await ensureSelfCoachClientLink(coachId, coachManagesPlans);
    return c.json({ client, coachManagesPlans }, 201);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachClientsRoutes.delete("/self", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  if (isAdmin) {
    return c.json({ error: "Admins cannot unlink themselves as a client." }, 403);
  }
  try {
    await removeSelfCoachClientLink(coachId);
    return c.json({ ok: true });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachClientsRoutes.get("/:clientId", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  const clientId = c.req.param("clientId");
  try {
    const client = await getCoachClient(coachId, clientId, isAdmin);
    return c.json({ client });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachClientsRoutes.get("/:clientId/plan-control", async (c) => {
  const coachId = getCoachUserId(c);
  const clientId = c.req.param("clientId");
  const isAdmin = getCoachRole(c) === "admin";
  const isSelf = !isAdmin && coachId === clientId;

  try {
    if (!isSelf) {
      await assertCoachCanAccessClient(coachId, clientId, isAdmin);
    }
    const coaching = await fetchMemberCoachingStatus(clientId);
    return c.json({
      clientId,
      coachManagesPlans: coaching.isCoached && coaching.coachManagesPlans,
      isCoached: coaching.isCoached,
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachClientsRoutes.patch("/:clientId/link-status", async (c) => {
  const coachId = getCoachUserId(c);
  const clientId = c.req.param("clientId");
  const isAdmin = getCoachRole(c) === "admin";

  try {
    const body = await parseJsonBody(c);
    const status = String(body.status ?? "");
    if (status !== "active" && status !== "paused" && status !== "archived") {
      jsonError(400, "status must be active, paused, or archived.");
    }
    const { updateCoachClientLinkStatus } = await import("../../services/member-coach-link.js");
    const result = await updateCoachClientLinkStatus(
      coachId,
      clientId,
      isAdmin,
      status
    );
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachClientsRoutes.patch("/:clientId/plan-control", async (c) => {
  const coachId = getCoachUserId(c);
  const clientId = c.req.param("clientId");
  const isAdmin = getCoachRole(c) === "admin";
  const isSelf = !isAdmin && coachId === clientId;

  try {
    if (!(await coachClientsTableExists())) {
      jsonError(503, "Coaching is not set up yet. Run database migrations.");
    }

    if (!isSelf) {
      await assertCoachCanAccessClient(coachId, clientId, isAdmin);
    }

    const body = await parseJsonBody(c);
    if (typeof body.coachManagesPlans !== "boolean") {
      jsonError(400, "coachManagesPlans (boolean) is required.");
    }

    const manages = body.coachManagesPlans;
    const existing = await query<{ client_id: string; coach_id: string }>(
      `SELECT client_id, coach_id FROM coach_clients WHERE client_id = $1 LIMIT 1`,
      [clientId]
    );

    if (!existing.rows[0]) {
      if (!manages) {
        return c.json({ clientId, coachManagesPlans: false, isCoached: false });
      }
      if (isSelf) {
        await ensureSelfCoachClientLink(coachId, true);
      } else {
        await query(
          `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
           VALUES ($1, $2, 'active', TRUE)`,
          [coachId, clientId]
        );
      }
    } else if (isSelf && !manages) {
      await removeSelfCoachClientLink(coachId);
      return c.json({ clientId, coachManagesPlans: false, isCoached: false });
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
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

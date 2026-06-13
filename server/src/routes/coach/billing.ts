import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import {
  getCoachUserId,
  getCoachRole,
  coachPortalAuthMiddleware,
} from "../../middleware/coach-auth.js";
import {
  createCoachBillingPortalSession,
  createCoachCheckoutSession,
  getCoachBillingStatus,
} from "../../services/stripe-billing.js";

export const coachBillingRoutes = new Hono();

coachBillingRoutes.use("*", coachPortalAuthMiddleware);

coachBillingRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  const role = getCoachRole(c);
  if (role !== "coach") {
    return c.json({ error: "Coach account required." }, 403);
  }
  try {
    const status = await getCoachBillingStatus(coachId);
    return c.json({
      billingLive: status.billingLive,
      stripeConfigured: status.stripeConfigured,
      plan: status.plan,
      payments: status.payments,
      subscription: status.public,
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachBillingRoutes.post("/checkout", async (c) => {
  const coachId = getCoachUserId(c);
  const role = getCoachRole(c);
  if (role !== "coach") {
    return c.json({ error: "Coach account required." }, 403);
  }
  try {
    const body = await parseJsonBody(c);
    const returnPath =
      body.returnPath != null ? String(body.returnPath).trim() : undefined;
    const session = await createCoachCheckoutSession(coachId, returnPath);
    return c.json(session);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachBillingRoutes.post("/portal", async (c) => {
  const coachId = getCoachUserId(c);
  const role = getCoachRole(c);
  if (role !== "coach") {
    return c.json({ error: "Coach account required." }, 403);
  }
  try {
    const body = await parseJsonBody(c);
    const returnPath =
      body.returnPath != null ? String(body.returnPath).trim() : undefined;
    const session = await createCoachBillingPortalSession(coachId, returnPath);
    return c.json(session);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

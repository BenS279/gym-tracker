import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { rethrowHttpException } from "../../lib/http.js";
import { handleStripeWebhook } from "../../services/stripe-billing.js";

export const stripeWebhookRoutes = new Hono();

stripeWebhookRoutes.post("/", async (c) => {
  try {
    const rawBody = await c.req.text();
    const signature = c.req.header("stripe-signature");
    const result = await handleStripeWebhook(rawBody, signature);
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

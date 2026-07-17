import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { authMiddleware, getAuthUserId } from "../middleware/auth.js";
import {
  getWebPushPublicKey,
  isWebPushConfigured,
  removeWebPushSubscription,
  saveWebPushSubscription,
} from "../services/web-push.js";

export const pushRoutes = new Hono();

pushRoutes.get("/vapid-public-key", (c) => {
  return c.json({
    configured: isWebPushConfigured(),
    publicKey: getWebPushPublicKey(),
  });
});

pushRoutes.use("*", authMiddleware);

pushRoutes.post("/subscribe", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const keys = body.keys as { p256dh?: unknown; auth?: unknown } | undefined;
    await saveWebPushSubscription(userId, {
      endpoint: String(body.endpoint ?? ""),
      keys: {
        p256dh: keys?.p256dh != null ? String(keys.p256dh) : undefined,
        auth: keys?.auth != null ? String(keys.auth) : undefined,
      },
      userAgent: c.req.header("User-Agent") ?? null,
    });
    return c.json({ ok: true });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

pushRoutes.delete("/subscribe", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const endpoint = String(body.endpoint ?? "").trim();
    if (!endpoint) {
      return c.json({ error: "endpoint is required." }, 400);
    }
    await removeWebPushSubscription(userId, endpoint);
    return c.json({ ok: true });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

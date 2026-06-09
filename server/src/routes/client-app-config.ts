import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { defaultCoachClientAppConfig } from "../lib/client-app-config.js";
import { getMemberClientAppConfig } from "../services/coach-client-app-config.js";

export const clientAppConfigRoutes = new Hono();

clientAppConfigRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const config = await getMemberClientAppConfig(userId);
    return c.json({
      coached: Boolean(config),
      config: config ?? defaultCoachClientAppConfig(),
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

clientAppConfigRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

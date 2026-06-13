import { Hono } from "hono";
import { isCoachSignupEnabled } from "../lib/coach-signup-config.js";

export const publicSiteConfigRoutes = new Hono();

publicSiteConfigRoutes.get("/", (c) =>
  c.json({
    coachSignupEnabled: isCoachSignupEnabled(),
  })
);

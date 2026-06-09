import { createMiddleware } from "hono/factory";
import {
  coachPortalRootDomain,
  parseCoachPortalSlugFromHost,
  readRequestHost,
} from "../lib/coach-portal-host.js";

/** Admin API and login are only allowed on the apex host, not coach client subdomains. */
export const apexAdminHostMiddleware = createMiddleware(async (c, next) => {
  const host = readRequestHost(c.req.header("host"), c.req.header("x-forwarded-host"));
  const portalSlug = parseCoachPortalSlugFromHost(host);
  if (portalSlug) {
    return c.json(
      {
        error: `Admin is only available at https://${coachPortalRootDomain()}/admin/.`,
        code: "ADMIN_APEX_ONLY",
      },
      403
    );
  }
  await next();
});

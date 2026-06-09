import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import {
  readPortalSlugFromRequest,
  readRequestHost,
} from "../lib/coach-portal-host.js";
import {
  defaultCoachClientAppConfig,
  type CoachClientAppConfig,
} from "../lib/client-app-config.js";
import { getCoachClientAppConfig } from "../services/coach-client-app-config.js";
import { getCoachPortalBySubdomain } from "../services/coach-portals.js";
import { query } from "../db.js";

export const publicPortalRoutes = new Hono();

function publicPortalConfig(config: CoachClientAppConfig) {
  return {
    branding: config.branding,
    theme: config.theme,
    login: config.login,
    layout: config.layout,
    sections: config.sections,
    modules: config.modules,
    navigation: config.navigation,
    version: config.version,
  };
}

publicPortalRoutes.get("/", async (c) => {
  try {
    const host = readRequestHost(c.req.header("host"), c.req.header("x-forwarded-host"));
    const slug = readPortalSlugFromRequest(host, c.req.query("slug"));
    if (!slug) {
      return c.json({ error: "Coach portal not found." }, 404);
    }

    const portal = await getCoachPortalBySubdomain(slug);
    if (!portal) {
      return c.json({ error: "Coach portal not found." }, 404);
    }

    const coachRes = await query<{ display_name: string }>(
      `SELECT display_name FROM users WHERE id = $1 LIMIT 1`,
      [portal.coachId]
    );
    const coachDisplayName = coachRes.rows[0]?.display_name ?? null;
    const config = await getCoachClientAppConfig(portal.coachId);

    return c.json({
      portal: {
        subdomain: portal.subdomain,
        portalUrl: portal.portalUrl,
        coachDisplayName,
      },
      config: publicPortalConfig(config ?? defaultCoachClientAppConfig()),
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

publicPortalRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

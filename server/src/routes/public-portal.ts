import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import {
  readPortalRequestHost,
  readPortalSlugFromRequest,
} from "../lib/coach-portal-host.js";
import {
  defaultCoachClientAppConfig,
  type CoachClientAppConfig,
} from "../lib/client-app-config.js";
import {
  buildWebAppManifest,
  parseImageDataUrl,
  resolveHomeScreenIconDataUrl,
} from "../lib/web-app-manifest.js";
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

async function resolvePortalContext(c: {
  req: {
    header: (name: string) => string | undefined;
    query: (name: string) => string | undefined;
  };
}) {
  const host = readPortalRequestHost(c.req.header("host"), c.req.header("x-forwarded-host"));
  const slug = readPortalSlugFromRequest(host, c.req.query("slug"));
  if (!slug) return null;

  const portal = await getCoachPortalBySubdomain(slug);
  if (!portal) return null;

  const config = await getCoachClientAppConfig(portal.coachId);
  return { slug, portal, config: config ?? defaultCoachClientAppConfig() };
}

function portalAssetQuery(c: {
  req: { query: (name: string) => string | undefined };
}): string {
  const slug = c.req.query("slug")?.trim();
  return slug ? `?slug=${encodeURIComponent(slug)}` : "";
}

function resolvePortalWebOrigin(c: {
  req: { header: (name: string) => string | undefined };
}): string | null {
  const host = readPortalRequestHost(c.req.header("host"), c.req.header("x-forwarded-host"));
  if (!host) return null;
  const hostname = host.split(":")[0]?.trim().toLowerCase();
  if (!hostname) return null;
  const proto =
    c.req.header("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() || "https";
  return `${proto}://${hostname}`;
}

publicPortalRoutes.get("/", async (c) => {
  try {
    const ctx = await resolvePortalContext(c);
    if (!ctx) {
      return c.json({ error: "Coach portal not found." }, 404);
    }

    const coachRes = await query<{ display_name: string }>(
      `SELECT display_name FROM users WHERE id = $1 LIMIT 1`,
      [ctx.portal.coachId]
    );
    const coachDisplayName = coachRes.rows[0]?.display_name ?? null;

    return c.json({
      portal: {
        subdomain: ctx.portal.subdomain,
        portalUrl: ctx.portal.portalUrl,
        coachDisplayName,
      },
      config: publicPortalConfig(ctx.config),
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

publicPortalRoutes.get("/manifest.webmanifest", async (c) => {
  try {
    const ctx = await resolvePortalContext(c);
    if (!ctx) {
      return c.json({ error: "Coach portal not found." }, 404);
    }

    const apiPrefix = (process.env.API_PATH_PREFIX ?? "").replace(/\/$/, "");
    const iconUrl = `${apiPrefix}/public/portal/apple-touch-icon${portalAssetQuery(c)}`;
    const origin = resolvePortalWebOrigin(c);
    const appRoot = origin ? `${origin}/` : "/";
    const manifest = buildWebAppManifest(ctx.config, {
      iconUrl,
      startUrl: appRoot,
      scope: appRoot,
    });
    c.header("Cache-Control", "public, max-age=60");
    return c.json(manifest, 200, {
      "Content-Type": "application/manifest+json; charset=utf-8",
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

publicPortalRoutes.get("/apple-touch-icon", async (c) => {
  try {
    const ctx = await resolvePortalContext(c);
    if (!ctx) {
      return c.body(null, 404);
    }

    const dataUrl = resolveHomeScreenIconDataUrl(ctx.config.branding);
    if (!dataUrl) {
      return c.body(null, 404);
    }

    const parsed = parseImageDataUrl(dataUrl);
    if (!parsed) {
      return c.body(null, 404);
    }

    c.header("Cache-Control", "public, max-age=300");
    return c.body(new Uint8Array(parsed.buffer), 200, {
      "Content-Type": parsed.contentType,
    });
  } catch {
    return c.body(null, 404);
  }
});

publicPortalRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));
publicPortalRoutes.all("/manifest.webmanifest", (c) =>
  c.json({ error: "Method not allowed." }, 405)
);
publicPortalRoutes.all("/apple-touch-icon", (c) => c.json({ error: "Method not allowed." }, 405));

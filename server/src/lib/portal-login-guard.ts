import type { Context } from "hono";
import type { LoginFailureReason } from "./login-failure.js";
import {
  coachPortalRootDomain,
  normalizePortalSubdomain,
  parseCoachPortalSlugFromHost,
  parseHostFromUrl,
  readPortalRequestHost,
  readPortalSlugFromRequest,
} from "./coach-portal-host.js";
import { jsonError } from "./http.js";
import {
  getCoachPortal,
  getCoachPortalBySubdomain,
} from "../services/coach-portals.js";
import { resolveMemberPortalLogin } from "../services/portal-coach-link.js";
import type { UserRole } from "./user-account.js";

export type PortalLoginCheck =
  | { allowed: true }
  | { allowed: false; reason: LoginFailureReason; message: string };

export function resolvePortalSlugFromRequest(
  c: Context,
  explicitSlug?: string | null
): string | null {
  const fromClient = normalizePortalSubdomain(String(explicitSlug ?? "").trim());
  if (fromClient) return fromClient;

  const headerSlug = normalizePortalSubdomain(c.req.header("x-coach-portal-slug") ?? "");
  if (headerSlug) return headerSlug;

  const host = readPortalRequestHost(
    c.req.header("host"),
    c.req.header("x-forwarded-host")
  );
  const fromHost = readPortalSlugFromRequest(host, c.req.query("slug"));
  if (fromHost) return fromHost;

  const originHost = parseHostFromUrl(c.req.header("origin"));
  const fromOrigin = parseCoachPortalSlugFromHost(originHost);
  if (fromOrigin) return fromOrigin;

  const refererHost = parseHostFromUrl(c.req.header("referer"));
  return parseCoachPortalSlugFromHost(refererHost);
}

export async function resolvePortalCoachIdFromRequest(
  c: Context,
  explicitSlug?: string | null
): Promise<string | null> {
  const slug = resolvePortalSlugFromRequest(c, explicitSlug);
  if (!slug) return null;

  const portal = await getCoachPortalBySubdomain(slug);
  return portal?.coachId ?? null;
}

export async function checkPortalLoginAllowed(
  c: Context,
  user: { id: string; role: UserRole },
  explicitSlug?: string | null
): Promise<PortalLoginCheck> {
  const portalSlug = resolvePortalSlugFromRequest(c, explicitSlug);
  const portalCoachId = portalSlug
    ? (await getCoachPortalBySubdomain(portalSlug))?.coachId ?? null
    : await resolvePortalCoachIdFromRequest(c, explicitSlug);

  if (!portalCoachId) return { allowed: true };

  if (user.role === "coach") {
    if (user.id === portalCoachId) {
      return { allowed: true };
    }
    const ownPortal = await getCoachPortal(user.id);
    const dashboardUrl = ownPortal
      ? `${ownPortal.portalUrl}/coach/`
      : `https://${coachPortalRootDomain()}/coach/`;
    return {
      allowed: false,
      reason: "portal_coach_wrong_host",
      message: `This portal is for your clients. Sign in to your coach dashboard at ${dashboardUrl}`,
    };
  }

  if (user.role === "admin") {
    return {
      allowed: false,
      reason: "portal_admin_wrong_host",
      message: `Admins sign in at https://${coachPortalRootDomain()}/admin/ — not on a client portal.`,
    };
  }

  const portalAccess = await resolveMemberPortalLogin(
    user.id,
    portalCoachId,
    portalSlug
  );
  if (portalAccess === "wrong_coach") {
    return {
      allowed: false,
      reason: "portal_not_registered",
      message: "This account is not registered with this coach. Use your coach's portal link.",
    };
  }

  return { allowed: true };
}

export async function assertPortalLoginAllowed(
  c: Context,
  user: { id: string; role: UserRole },
  explicitSlug?: string | null
): Promise<void> {
  const check = await checkPortalLoginAllowed(c, user, explicitSlug);
  if (!check.allowed) {
    jsonError(403, check.message);
  }
}

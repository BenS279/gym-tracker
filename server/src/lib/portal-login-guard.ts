import type { Context } from "hono";
import type { LoginFailureReason } from "./login-failure.js";
import {
  coachPortalRootDomain,
  parseCoachPortalSlugFromHost,
  readRequestHost,
} from "./coach-portal-host.js";
import { jsonError } from "./http.js";
import {
  getCoachPortal,
  getCoachPortalBySubdomain,
} from "../services/coach-portals.js";
import { fetchMemberCoachingStatus } from "../services/coaching-access.js";
import type { UserRole } from "./user-account.js";

export type PortalLoginCheck =
  | { allowed: true }
  | { allowed: false; reason: LoginFailureReason; message: string };

export async function resolvePortalCoachIdFromRequest(c: Context): Promise<string | null> {
  const host = readRequestHost(c.req.header("host"), c.req.header("x-forwarded-host"));
  const origin = c.req.header("origin");
  const originHost = origin ? (() => {
    try {
      return new URL(origin).host;
    } catch {
      return undefined;
    }
  })() : undefined;

  const slug =
    parseCoachPortalSlugFromHost(host) ?? parseCoachPortalSlugFromHost(originHost);
  if (!slug) return null;

  const portal = await getCoachPortalBySubdomain(slug);
  return portal?.coachId ?? null;
}

export async function checkPortalLoginAllowed(
  c: Context,
  user: { id: string; role: UserRole }
): Promise<PortalLoginCheck> {
  const portalCoachId = await resolvePortalCoachIdFromRequest(c);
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

  const coaching = await fetchMemberCoachingStatus(user.id);
  if (!coaching.isCoached || coaching.coachId !== portalCoachId) {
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
  user: { id: string; role: UserRole }
): Promise<void> {
  const check = await checkPortalLoginAllowed(c, user);
  if (!check.allowed) {
    jsonError(403, check.message);
  }
}

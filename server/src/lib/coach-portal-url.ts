import { getAppPublicUrl } from "./app-url.js";
import { getCoachPortal } from "../services/coach-portals.js";
import { fetchMemberCoachingStatus } from "../services/coaching-access.js";

/** Coach client portal base URL (no trailing slash), or apex fallback. */
export async function resolveCoachPortalBaseUrl(coachId: string): Promise<string> {
  const portal = await getCoachPortal(coachId);
  if (portal?.status === "active" && portal.portalUrl) {
    return portal.portalUrl.replace(/\/$/, "");
  }
  return getAppPublicUrl();
}

/** Member app base URL — uses their coach's portal when linked. */
export async function resolveMemberPortalBaseUrl(memberId: string): Promise<string> {
  const coaching = await fetchMemberCoachingStatus(memberId);
  if (coaching.isCoached && coaching.coachId) {
    return resolveCoachPortalBaseUrl(coaching.coachId);
  }
  return getAppPublicUrl();
}

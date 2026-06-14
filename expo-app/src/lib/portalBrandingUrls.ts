import { getCoachPortalSlugFromHost } from "./coachPortal";

function portalQueryString(): string {
  if (typeof window === "undefined") return "";
  const slug = getCoachPortalSlugFromHost();
  if (!slug) return "";
  const host = window.location.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1") {
    return `?slug=${encodeURIComponent(slug)}`;
  }
  return "";
}

/** Same-origin API base used by the client app on web. */
export function resolveWebApiBase(): string {
  if (typeof window === "undefined") return "/api";
  return `${window.location.origin.replace(/\/$/, "")}/api`;
}

export function portalManifestUrl(): string {
  return `${resolveWebApiBase()}/public/portal/manifest.webmanifest${portalQueryString()}`;
}

export function portalAppleTouchIconUrl(): string {
  return `${resolveWebApiBase()}/public/portal/apple-touch-icon${portalQueryString()}`;
}

export function isCoachPortalWebHost(): boolean {
  return getCoachPortalSlugFromHost() !== null;
}

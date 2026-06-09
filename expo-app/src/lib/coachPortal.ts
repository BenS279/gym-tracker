import type { CoachClientAppConfig } from "./clientAppConfig";

const PORTAL_ROOT =
  (process.env.EXPO_PUBLIC_PORTAL_ROOT_DOMAIN as string | undefined)?.trim().toLowerCase() ||
  "yourpt.app";

const SUBDOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$/;

const RESERVED_PORTAL_SUBDOMAINS = new Set([
  "www",
  "api",
  "admin",
  "coach",
  "app",
  "dev",
  "staging",
  "test",
  "mail",
  "email",
  "login",
  "static",
  "cdn",
  "assets",
  "help",
  "support",
  "status",
  "blog",
  "docs",
]);

export interface PublicCoachPortalResponse {
  portal: {
    subdomain: string;
    portalUrl: string;
    coachDisplayName: string | null;
  };
  config: CoachClientAppConfig;
}

function normalizeSlug(raw: string): string | null {
  const slug = raw.trim().toLowerCase().replace(/_/g, "-");
  if (!SUBDOMAIN_RE.test(slug) || RESERVED_PORTAL_SUBDOMAINS.has(slug)) return null;
  return slug;
}

export function coachPortalRootDomain(): string {
  return PORTAL_ROOT;
}

export function coachPortalApexUrl(): string {
  const configured = process.env.EXPO_PUBLIC_PORTAL_APEX_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return `https://${PORTAL_ROOT}`;
}

export function getCoachPortalSlugFromHost(): string | null {
  if (typeof window === "undefined") return null;
  const hostname = window.location.hostname.toLowerCase();
  const rootSuffix = `.${PORTAL_ROOT}`;
  if (hostname.endsWith(rootSuffix) && hostname.length > rootSuffix.length) {
    const slug = hostname.slice(0, -rootSuffix.length);
    if (!slug.includes(".")) {
      return normalizeSlug(slug);
    }
    return null;
  }
  if (hostname.endsWith(".localhost")) {
    const slug = hostname.slice(0, -".localhost".length);
    if (slug && !slug.includes(".")) {
      return normalizeSlug(slug);
    }
  }
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    const params = new URLSearchParams(window.location.search);
    const devSlug = params.get("portalSlug");
    if (devSlug) return normalizeSlug(devSlug);
  }
  return null;
}

export function isCoachPortalHost(): boolean {
  return getCoachPortalSlugFromHost() !== null;
}

export function portalUrlForSlug(slug: string): string {
  return `https://${slug}.${PORTAL_ROOT}`;
}

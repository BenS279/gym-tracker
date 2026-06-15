/** Apex domain for coach client portals (e.g. strivecoaching.yourpt.app). */
export function coachPortalRootDomain(): string {
  return (process.env.COACH_PORTAL_ROOT_DOMAIN ?? "yourpt.app").trim().toLowerCase();
}

export const RESERVED_PORTAL_SUBDOMAINS = new Set([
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

const SUBDOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$/;

export function normalizePortalSubdomain(raw: string): string | null {
  const slug = raw.trim().toLowerCase().replace(/_/g, "-");
  if (!SUBDOMAIN_RE.test(slug)) return null;
  if (RESERVED_PORTAL_SUBDOMAINS.has(slug)) return null;
  return slug;
}

export function portalUrlForSubdomain(subdomain: string): string {
  const root = coachPortalRootDomain();
  return `https://${subdomain}.${root}`;
}

function hostWithoutPort(host: string): string {
  return host.split(":")[0]?.trim().toLowerCase() ?? "";
}

/** Extract coach portal slug from Host / X-Forwarded-Host (production + *.localhost dev). */
export function parseCoachPortalSlugFromHost(host: string | undefined): string | null {
  if (!host) return null;
  const hostname = hostWithoutPort(host);
  if (!hostname) return null;

  const root = coachPortalRootDomain();
  const rootSuffix = `.${root}`;
  if (hostname.endsWith(rootSuffix) && hostname.length > rootSuffix.length) {
    const slug = hostname.slice(0, -rootSuffix.length);
    if (!slug.includes(".")) {
      return normalizePortalSubdomain(slug);
    }
    return null;
  }

  if (hostname.endsWith(".localhost")) {
    const slug = hostname.slice(0, -".localhost".length);
    if (slug && !slug.includes(".")) {
      return normalizePortalSubdomain(slug);
    }
  }

  return null;
}

export function readPortalSlugFromRequest(
  hostHeader: string | undefined,
  querySlug: string | undefined
): string | null {
  const fromHost = parseCoachPortalSlugFromHost(hostHeader);
  if (fromHost) return fromHost;
  if (querySlug?.trim()) {
    return normalizePortalSubdomain(querySlug);
  }
  return null;
}

export function readRequestHost(
  hostHeader: string | undefined,
  forwardedHost: string | undefined
): string | undefined {
  return forwardedHost?.trim() || hostHeader?.trim() || undefined;
}

/** Prefer the host that identifies a coach portal when proxy headers disagree. */
export function readPortalRequestHost(
  hostHeader: string | undefined,
  forwardedHost: string | undefined
): string | undefined {
  const host = hostHeader?.trim();
  const forwarded = forwardedHost?.trim();
  if (host && forwarded && host !== forwarded) {
    if (parseCoachPortalSlugFromHost(forwarded)) return forwarded;
    if (parseCoachPortalSlugFromHost(host)) return host;
  }
  return readRequestHost(hostHeader, forwardedHost);
}

export function parseHostFromUrl(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    return new URL(value).host;
  } catch {
    return undefined;
  }
}

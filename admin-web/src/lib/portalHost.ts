const PORTAL_ROOT =
  (import.meta.env.VITE_PORTAL_ROOT_DOMAIN as string | undefined)?.trim().toLowerCase() ||
  "yourpt.app";

const RESERVED = new Set([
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

function normalizeSlug(raw: string): string | null {
  const slug = raw.trim().toLowerCase().replace(/_/g, "-");
  if (!SUBDOMAIN_RE.test(slug) || RESERVED.has(slug)) return null;
  return slug;
}

export function getCoachPortalSlugFromHost(): string | null {
  if (typeof window === "undefined") return null;
  const hostname = window.location.hostname.toLowerCase();
  const rootSuffix = `.${PORTAL_ROOT}`;
  if (hostname.endsWith(rootSuffix) && hostname.length > rootSuffix.length) {
    const label = hostname.slice(0, -rootSuffix.length);
    if (!label.includes(".")) {
      return normalizeSlug(label);
    }
  }
  return null;
}

export function portalApexUrl(): string {
  const configured = import.meta.env.VITE_PORTAL_APEX_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return `https://${PORTAL_ROOT}`;
}

/** Client portals must not serve the admin SPA — redirect to apex /admin/. */
export function redirectAdminFromCoachPortal(): void {
  if (getCoachPortalSlugFromHost()) {
    window.location.replace(`${portalApexUrl()}/admin/`);
  }
}

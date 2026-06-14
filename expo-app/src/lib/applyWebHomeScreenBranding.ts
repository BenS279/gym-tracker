import {
  isCoachPortalWebHost,
  portalAppleTouchIconUrl,
  portalManifestUrl,
} from "./portalBrandingUrls";

function setMeta(name: string, content: string) {
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("name", name);
    document.head.appendChild(el);
  }
  el.content = content;
}

function setLink(rel: string, href: string) {
  let el = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

function defaultIconHref(): string {
  const base = (process.env.EXPO_BASE_PATH ?? "").replace(/\/$/, "");
  const prefix = base ? (base.startsWith("/") ? base : `/${base}`) : "";
  return `${prefix}/favicon.ico`;
}

export interface WebHomeScreenBranding {
  appName: string;
  homeScreenName: string;
  homeScreenIconDataUrl: string | null;
  logoDataUrl: string | null;
  themeColor: string;
  backgroundColor: string;
}

export function applyWebHomeScreenBranding(opts: WebHomeScreenBranding): void {
  if (typeof document === "undefined") return;

  const shortName = opts.homeScreenName.trim() || opts.appName.trim() || "YourPT";
  const onCoachPortal = isCoachPortalWebHost();
  const iconHref = onCoachPortal
    ? portalAppleTouchIconUrl()
    : opts.homeScreenIconDataUrl || opts.logoDataUrl || defaultIconHref();
  const manifestHref = onCoachPortal ? portalManifestUrl() : defaultManifestHref();

  document.title = opts.appName.trim() || "YourPT.app";
  setMeta("apple-mobile-web-app-title", shortName);
  setMeta("theme-color", opts.themeColor);
  setLink("apple-touch-icon", iconHref);
  setLink("manifest", manifestHref);
}

function defaultManifestHref(): string {
  const base = (process.env.EXPO_BASE_PATH ?? "").replace(/\/$/, "");
  const prefix = base ? (base.startsWith("/") ? base : `/${base}`) : "";
  return `${prefix}/manifest.json`;
}

let manifestObjectUrl: string | null = null;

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
  const iconHref =
    opts.homeScreenIconDataUrl || opts.logoDataUrl || defaultIconHref();

  document.title = opts.appName.trim() || "YourPT.app";
  setMeta("apple-mobile-web-app-title", shortName);
  setMeta("theme-color", opts.themeColor);
  setLink("apple-touch-icon", iconHref);

  if (manifestObjectUrl) {
    URL.revokeObjectURL(manifestObjectUrl);
    manifestObjectUrl = null;
  }

  const iconType = iconHref.startsWith("data:") ? "image/png" : "image/x-icon";
  const manifest = {
    name: opts.appName.trim() || "YourPT.app",
    short_name: shortName,
    description: "Track workouts, nutrition, and progress.",
    display: "standalone",
    orientation: "portrait",
    theme_color: opts.themeColor,
    background_color: opts.backgroundColor,
    start_url: ".",
    scope: ".",
    icons: [
      {
        src: iconHref,
        sizes: "180x180",
        type: iconType,
        purpose: "any",
      },
    ],
  };

  manifestObjectUrl = URL.createObjectURL(
    new Blob([JSON.stringify(manifest)], { type: "application/json" })
  );
  setLink("manifest", manifestObjectUrl);
}

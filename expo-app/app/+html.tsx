import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

/** Matches EXPO_BASE_PATH at build time (DigitalOcean subpath hosting). */
const portalRoot =
  (process.env.EXPO_PUBLIC_PORTAL_ROOT_DOMAIN as string | undefined)?.trim().toLowerCase() ||
  "yourpt.app";

const bootstrapScript = `
(function () {
  try {
    var host = location.hostname.toLowerCase();
    var root = ${JSON.stringify(portalRoot)};
    var slug = null;
    var rootSuffix = "." + root;
    if (host.endsWith(rootSuffix) && host.length > rootSuffix.length) {
      var candidate = host.slice(0, -rootSuffix.length);
      if (candidate.indexOf(".") === -1) slug = candidate;
    } else if (host.endsWith(".localhost")) {
      var localSlug = host.slice(0, -".localhost".length);
      if (localSlug && localSlug.indexOf(".") === -1) slug = localSlug;
    } else if (host === "localhost" || host === "127.0.0.1") {
      slug = new URLSearchParams(location.search).get("portalSlug");
    }
    if (!slug) return;

    var query =
      host === "localhost" || host === "127.0.0.1"
        ? "?slug=" + encodeURIComponent(slug)
        : "";
    var apiBase = "/api";
    var portalUrl = apiBase + "/public/portal" + query;
    var iconUrl = apiBase + "/public/portal/apple-touch-icon" + query;
    var manifestUrl = apiBase + "/public/portal/manifest.webmanifest" + query;
    var standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator && window.navigator.standalone);

    if (!standalone) {
      var manifestLink = document.querySelector('link[rel="manifest"]');
      if (manifestLink) manifestLink.setAttribute("href", manifestUrl);
      var iconLink = document.querySelector('link[rel="apple-touch-icon"]');
      if (iconLink) iconLink.setAttribute("href", iconUrl);
    }

    fetch(portalUrl, { credentials: "include" })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        var branding = data && data.config && data.config.branding;
        if (!branding) return;
        var custom = branding.homeScreen && branding.homeScreen.name;
        var name = (custom && String(custom).trim()) || String(branding.appName || "YourPT").trim();
        name = name.slice(0, 12) || "YourPT";

        var titleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
        if (titleMeta) titleMeta.setAttribute("content", name);
        if (branding.appName) document.title = branding.appName;
      })
      .catch(function () {});
  } catch (e) {}
})();
`.trim();

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1"
        />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="YourPT" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#0b0f19" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/favicon.ico" />
        <script dangerouslySetInnerHTML={{ __html: bootstrapScript }} />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}

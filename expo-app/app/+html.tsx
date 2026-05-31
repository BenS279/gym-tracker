import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

/** Matches EXPO_BASE_PATH at build time (DigitalOcean subpath hosting). */
const basePath = (process.env.EXPO_BASE_PATH ?? "").replace(/\/$/, "");
const prefix = basePath ? (basePath.startsWith("/") ? basePath : `/${basePath}`) : "";

/**
 * Must load AFTER ScrollViewStyleReset — Expo injects `#root,body,html{height:100%}` which
 * breaks iOS home-screen layout (black band under the tab bar) unless we override it.
 */
const PWA_VIEWPORT_CSS = `
  html, body, #root {
    height: 100dvh !important;
    min-height: 100dvh !important;
    max-height: 100dvh !important;
    width: 100% !important;
    margin: 0 !important;
    overflow: hidden !important;
    box-sizing: border-box !important;
  }
  html {
    height: -webkit-fill-available !important;
    min-height: -webkit-fill-available !important;
  }
  body {
    background-color: #0b0f19 !important;
  }
  #root {
    display: flex !important;
    flex-direction: column !important;
    flex: 1 !important;
  }
  /* Home-screen app: pin root to visible viewport (no extra body below) */
  html.ios-standalone #root {
    position: fixed !important;
    top: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    left: 0 !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
  }
`;

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"
        />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Gym Tracker" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#0b0f19" />
        <link rel="manifest" href={`${prefix}/manifest.json`} />
        <link rel="apple-touch-icon" href={`${prefix}/favicon.ico`} />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone; if(s)document.documentElement.classList.add("ios-standalone");}catch(e){}})();`,
          }}
        />
        <ScrollViewStyleReset />
        <style id="pwa-viewport-fix" dangerouslySetInnerHTML={{ __html: PWA_VIEWPORT_CSS }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

/** Matches EXPO_BASE_PATH at build time (DigitalOcean subpath hosting). */
const basePath = (process.env.EXPO_BASE_PATH ?? "").replace(/\/$/, "");
const prefix = basePath ? (basePath.startsWith("/") ? basePath : `/${basePath}`) : "";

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
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body {
                width: 100%;
                height: 100%;
                margin: 0;
                padding: 0;
                overflow: hidden;
                background-color: var(--app-bg, #f6f7fb);
              }
              body {
                min-height: 100dvh;
                min-height: -webkit-fill-available;
              }
              body > div,
              #root {
                display: flex;
                flex-direction: column;
                flex: 1;
                width: 100%;
                min-height: 100dvh;
                min-height: -webkit-fill-available;
                background-color: var(--app-bg, #f6f7fb);
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

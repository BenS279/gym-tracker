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
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html {
                height: 100%;
                height: 100dvh;
                height: -webkit-fill-available;
              }
              body {
                margin: 0;
                overflow: hidden;
                background-color: #0b0f19;
                height: 100%;
                height: 100dvh;
                height: -webkit-fill-available;
                min-height: 100dvh;
                min-height: -webkit-fill-available;
              }
              /* Expo static root — fill visible viewport (fixes iOS PWA gap under tab bar) */
              body > div,
              #root,
              #__next {
                display: flex;
                flex-direction: column;
                flex: 1;
                min-height: 100%;
                min-height: 100dvh;
                min-height: -webkit-fill-available;
                width: 100%;
                height: 100%;
                height: 100dvh;
                height: -webkit-fill-available;
                box-sizing: border-box;
              }
            `,
          }}
        />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}

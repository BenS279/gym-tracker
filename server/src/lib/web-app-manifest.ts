import type { ClientAppBranding, ClientAppTheme, CoachClientAppConfig } from "./client-app-config.js";

export function resolveHomeScreenShortName(branding: ClientAppBranding): string {
  const custom = branding.homeScreen?.name?.trim();
  if (custom) return custom.slice(0, 12);
  const appName = branding.appName?.trim();
  if (!appName) return "YourPT";
  if (appName.length <= 12) return appName;
  const firstWord = appName.split(/\s+/)[0] ?? appName;
  if (firstWord.length <= 12) return firstWord;
  return appName.slice(0, 12);
}

export function resolveHomeScreenIconDataUrl(branding: ClientAppBranding): string | null {
  return branding.homeScreen?.iconDataUrl ?? branding.logoDataUrl ?? null;
}

export function buildWebAppManifest(
  config: CoachClientAppConfig,
  opts: { iconUrl: string; startUrl?: string; scope?: string }
): Record<string, unknown> {
  const theme = config.theme;
  const themeColor =
    theme.backgroundColor || (theme.mode === "light" ? "#f6f7fb" : "#0b0f19");
  const shortName = resolveHomeScreenShortName(config.branding);

  return {
    name: config.branding.appName.trim() || "YourPT.app",
    short_name: shortName,
    description: "Track workouts, nutrition, and progress.",
    display: "standalone",
    orientation: "portrait",
    theme_color: themeColor,
    background_color: themeColor,
    start_url: opts.startUrl ?? ".",
    scope: opts.scope ?? ".",
    icons: [
      {
        src: opts.iconUrl,
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}

export function parseImageDataUrl(
  dataUrl: string
): { buffer: Buffer; contentType: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  try {
    return {
      contentType: match[1],
      buffer: Buffer.from(match[2], "base64"),
    };
  } catch {
    return null;
  }
}

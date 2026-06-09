import { coachPortalRootDomain } from "./coach-portal-host.js";

const LOCAL_DEV_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:8081",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:5175",
  "http://127.0.0.1:8081",
];

function parseOriginsEnv(raw: string | undefined): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

function coachPortalOriginPattern(): RegExp {
  const root = coachPortalRootDomain().replace(/\./g, "\\.");
  return new RegExp(
    `^https://[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?\\.${root}$`
  );
}

function localCoachPortalOriginPattern(): RegExp {
  return /^https?:\/\/[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?\.localhost(?::\d+)?$/;
}

/** Allowed browser origins for CORS (credentials mode). */
export function getAllowedOrigins(): Set<string> {
  const fromEnv = parseOriginsEnv(process.env.CORS_ALLOWED_ORIGINS);
  if (fromEnv.length > 0) {
    return new Set(fromEnv);
  }

  if (process.env.NODE_ENV === "production") {
    return new Set([
      "https://yourpt.app",
      "https://www.yourpt.app",
      "https://dev.sleeps.dev",
    ]);
  }

  return new Set(LOCAL_DEV_ORIGINS);
}

export function isCoachPortalOrigin(origin: string): boolean {
  if (coachPortalOriginPattern().test(origin)) return true;
  if (process.env.NODE_ENV !== "production" && localCoachPortalOriginPattern().test(origin)) {
    return true;
  }
  return false;
}

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  if (getAllowedOrigins().has(origin)) return true;
  return isCoachPortalOrigin(origin);
}

export function resolveCorsOrigin(origin: string | undefined): string | null {
  if (origin && isOriginAllowed(origin)) {
    return origin;
  }
  return null;
}

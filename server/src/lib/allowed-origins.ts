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

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  return getAllowedOrigins().has(origin);
}

export function resolveCorsOrigin(origin: string | undefined): string | null {
  if (origin && isOriginAllowed(origin)) {
    return origin;
  }
  return null;
}

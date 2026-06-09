import type pg from "pg";

/** Recover from accidental PowerShell paste in DO env vars. */
export function normalizeDatabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/postgres(?:ql)?:\/\/[^\s"'`]+/i);
  if (match && (trimmed.includes("$env:") || /DATABASE_URL\s*=/.test(trimmed))) {
    return match[0]!;
  }
  return trimmed;
}

function isManagedSsl(connectionString: string): boolean {
  return (
    /sslmode=(require|verify-ca|verify-full|prefer)/i.test(connectionString) ||
    /\.ondigitalocean\.com/i.test(connectionString) ||
    /:25060\//.test(connectionString) ||
    /:25060\?/.test(connectionString)
  );
}

/** Pool options for scripts and API — DigitalOcean / managed Postgres over SSL from Node. */
export function poolOptions(connectionString: string): pg.PoolConfig {
  const normalized = normalizeDatabaseUrl(connectionString);

  const timeouts: Pick<pg.PoolConfig, "connectionTimeoutMillis" | "idleTimeoutMillis"> = {
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
  };

  if (!isManagedSsl(normalized)) {
    return { connectionString: normalized, ...timeouts };
  }

  // pg v8+ honors sslmode=require as verify-full; drop it and use explicit ssl config.
  let url = normalized.replace(/([?&])sslmode=[^&]*/gi, "$1").replace(/[?&]$/, "");
  if (url.endsWith("?")) url = url.slice(0, -1);

  if (!/uselibpqcompat=true/i.test(url)) {
    url += url.includes("?") ? "&uselibpqcompat=true" : "?uselibpqcompat=true";
  }

  const caPem = process.env.DATABASE_CA_CERT?.trim();
  if (caPem) {
    return {
      connectionString: url,
      ssl: { rejectUnauthorized: true, ca: caPem },
      ...timeouts,
    };
  }

  // Managed Postgres (e.g. DigitalOcean) without a custom CA bundle.
  return {
    connectionString: url,
    ssl: { rejectUnauthorized: false },
    ...timeouts,
  };
}
import type pg from "pg";

function isManagedSsl(connectionString: string): boolean {
  return (
    /sslmode=require/i.test(connectionString) ||
    /\.ondigitalocean\.com/i.test(connectionString)
  );
}

/** Pool options for scripts and API — DigitalOcean / managed Postgres over SSL from Node. */
export function poolOptions(connectionString: string): pg.PoolConfig {
  if (!isManagedSsl(connectionString)) {
    return { connectionString };
  }

  // pg v8+ treats sslmode=require as verify-full unless libpq compat is enabled.
  let url = connectionString;
  if (!/uselibpqcompat=true/i.test(url)) {
    url += url.includes("?") ? "&uselibpqcompat=true" : "?uselibpqcompat=true";
  }

  return {
    connectionString: url,
    ssl: { rejectUnauthorized: false },
  };
}
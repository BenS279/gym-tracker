import { query } from "../db.js";

const cache = new Map<string, boolean>();

async function columnExists(table: string, column: string): Promise<boolean> {
  const key = `col:${table}.${column}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  const res = await query<{ ok: number }>(
    `SELECT 1 AS ok FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2
     LIMIT 1`,
    [table, column]
  );
  const exists = res.rows.length > 0;
  cache.set(key, exists);
  return exists;
}

async function tableExists(table: string): Promise<boolean> {
  const key = `table:${table}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  const res = await query<{ ok: number }>(
    `SELECT 1 AS ok FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = $1
     LIMIT 1`,
    [table]
  );
  const exists = res.rows.length > 0;
  cache.set(key, exists);
  return exists;
}

export async function usersHasMustResetPassword(): Promise<boolean> {
  return columnExists("users", "must_reset_password");
}

/** role/status/deleted_at/last_login_at from migration 009_admin.sql */
export async function usersHasAdminProfileColumns(): Promise<boolean> {
  return columnExists("users", "role");
}

export async function usersHasLastLoginAt(): Promise<boolean> {
  return columnExists("users", "last_login_at");
}

export async function loginEventsTableExists(): Promise<boolean> {
  return tableExists("login_events");
}

/** Clears cached schema checks (for tests). */
export function clearDbSchemaCache(): void {
  cache.clear();
}

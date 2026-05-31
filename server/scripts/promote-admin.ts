/**
 * Grant admin role to an existing user (production or local).
 *
 * Usage:
 *   cd server
 *   $env:DATABASE_URL="postgresql://..."   # production connection string
 *   npm run db:promote-admin -- dev
 */
import "dotenv/config";
import pg from "pg";
import { normalizeUsername } from "../src/lib/user-account.js";
import { poolOptions } from "../src/pool-config.js";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

async function main(): Promise<void> {
  const username = normalizeUsername(process.argv[2] ?? process.env.ADMIN_USERNAME ?? "");
  if (!username) {
    console.error("Usage: npm run db:promote-admin -- <username>");
    process.exit(1);
  }

  const pool = new pg.Pool(poolOptions(DATABASE_URL));
  try {
    const col = await pool.query<{ ok: number }>(
      `SELECT 1 AS ok FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role'
       LIMIT 1`
    );
    if (col.rows.length === 0) {
      console.error(
        "Column users.role is missing. Run: npm run db:migrate (applies 009_admin.sql)"
      );
      process.exit(1);
    }

    const res = await pool.query(
      `UPDATE users SET role = 'admin', status = 'active', blocked_at = NULL, blocked_reason = NULL
       WHERE username = $1
       RETURNING id, username, display_name, role`,
      [username]
    );
    if (res.rowCount === 0) {
      console.error(`No user found with username "${username}".`);
      process.exit(1);
    }
    const row = res.rows[0] as { username: string; display_name: string; role: string };
    console.log(`Promoted to admin: ${row.username} (${row.display_name})`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

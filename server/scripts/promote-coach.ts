/**
 * Grant coach role to an existing user.
 *
 * Usage:
 *   cd server
 *   npm run db:promote-coach -- coach
 */
import "dotenv/config";
import pg from "pg";
import { normalizeUsername } from "../src/lib/user-account.js";
import { poolOptions } from "../src/pool-config.js";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

async function main(): Promise<void> {
  const username = normalizeUsername(process.argv[2] ?? "");
  if (!username) {
    console.error("Usage: npm run db:promote-coach -- <username>");
    process.exit(1);
  }

  const pool = new pg.Pool(poolOptions(DATABASE_URL));
  try {
    const res = await pool.query(
      `UPDATE users SET role = 'coach', status = 'active', blocked_at = NULL, blocked_reason = NULL
       WHERE username = $1
       RETURNING id, username, display_name, role`,
      [username]
    );
    if (res.rowCount === 0) {
      console.error(`No user found with username "${username}".`);
      process.exit(1);
    }
    const row = res.rows[0] as { id: string; username: string; display_name: string; role: string };
    console.log(`Promoted to coach: ${row.username} (${row.display_name}) id=${row.id}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

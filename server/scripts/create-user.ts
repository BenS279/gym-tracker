/**
 * Create or update a user account (for production or fresh cloud databases).
 *
 * Usage:
 *   cd server
 *   npm run db:create-user -- myuser mypassword "My Name"
 *
 * Or set env vars: ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_DISPLAY_NAME
 */
import "dotenv/config";
import pg from "pg";
import { hashPassword } from "../src/lib/password.js";
import { poolOptions } from "../src/pool-config.js";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

function slugId(username: string): string {
  return username.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 64);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const username = (process.env.ADMIN_USERNAME ?? args[0] ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? args[1] ?? "";
  const displayName = (process.env.ADMIN_DISPLAY_NAME ?? args[2] ?? username).trim();

  if (!username || !password) {
    console.error("Usage: npm run db:create-user -- <username> <password> [displayName]");
    console.error("   Or set ADMIN_USERNAME, ADMIN_PASSWORD, and optionally ADMIN_DISPLAY_NAME.");
    process.exit(1);
  }

  const id = slugId(username);
  const passwordHash = hashPassword(password);

  const pool = new pg.Pool(poolOptions(DATABASE_URL));
  try {
    await pool.query(
      `INSERT INTO users (id, username, display_name, password_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET
         username = EXCLUDED.username,
         display_name = EXCLUDED.display_name,
         password_hash = EXCLUDED.password_hash,
         updated_at = NOW()`,
      [id, username, displayName, passwordHash]
    );
    console.log(`User ready: ${username} (${displayName})`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

/**
 * Create or update a user account (for production or fresh cloud databases).
 *
 * Usage:
 *   cd server
 *   npm run db:create-user -- myuser mypassword "My Name" [email@example.com]
 *
 * Or set env vars: ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_DISPLAY_NAME, ADMIN_EMAIL
 */
import "dotenv/config";
import pg from "pg";
import { hashPassword } from "../src/lib/password.js";
import {
  normalizeEmail,
  normalizeUsername,
  slugUserId,
  validateEmail,
} from "../src/lib/user-account.js";
import { poolOptions } from "../src/pool-config.js";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const username = normalizeUsername(process.env.ADMIN_USERNAME ?? args[0] ?? "");
  const password = process.env.ADMIN_PASSWORD ?? args[1] ?? "";
  const displayName = (process.env.ADMIN_DISPLAY_NAME ?? args[2] ?? username).trim();
  const emailRaw = (process.env.ADMIN_EMAIL ?? args[3] ?? "").trim();
  const email = emailRaw ? normalizeEmail(emailRaw) : null;
  if (email) {
    validateEmail(email);
  }

  if (!username || !password) {
    console.error("Usage: npm run db:create-user -- <username> <password> [displayName] [email]");
    console.error("   Or set ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_DISPLAY_NAME, and optionally ADMIN_EMAIL.");
    process.exit(1);
  }

  const id = slugUserId(username);
  const passwordHash = hashPassword(password);

  const pool = new pg.Pool(poolOptions(DATABASE_URL));
  try {
    const col = await pool.query<{ ok: number }>(
      `SELECT 1 AS ok FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'email'
       LIMIT 1`
    );
    const hasEmail = col.rows.length > 0;

    if (hasEmail) {
      await pool.query(
        `INSERT INTO users (id, username, display_name, password_hash, email)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           username = EXCLUDED.username,
           display_name = EXCLUDED.display_name,
           password_hash = EXCLUDED.password_hash,
           email = COALESCE(EXCLUDED.email, users.email),
           updated_at = NOW()`,
        [id, username, displayName, passwordHash, email]
      );
    } else {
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
      if (email) {
        console.warn("users.email column missing — run npm run db:migrate. Email not saved.");
      }
    }
    console.log(`User ready: ${username} (${displayName})${email ? ` <${email}>` : ""}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

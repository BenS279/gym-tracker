/**
 * Create load-test member accounts (loadtest001, loadtest002, …).
 *
 * Usage:
 *   cd server
 *   npm run db:seed-load-test-users -- 300
 *
 * Env:
 *   LOAD_TEST_USER_COUNT=300
 *   LOAD_TEST_USER_PREFIX=loadtest
 *   LOAD_TEST_PASSWORD=your-load-test-password
 *   LOAD_TEST_COACH_USERNAME=coachslug  (optional — links each user to this coach)
 */
import "dotenv/config";
import pg from "pg";
import { hashPassword } from "../src/lib/password.js";
import { normalizeUsername, slugUserId } from "../src/lib/user-account.js";
import { poolOptions } from "../src/pool-config.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

async function main(): Promise<void> {
  const count = Math.max(
    1,
    Math.trunc(Number(process.argv[2] || process.env.LOAD_TEST_USER_COUNT || 0))
  );
  const prefix = (process.env.LOAD_TEST_USER_PREFIX ?? "loadtest").trim().toLowerCase();
  const pad = Math.max(1, Number(process.env.LOAD_TEST_USER_PAD) || 3);
  const password = process.env.LOAD_TEST_PASSWORD?.trim();
  const coachUsername = process.env.LOAD_TEST_COACH_USERNAME?.trim().toLowerCase();

  if (!password) {
    console.error("Set LOAD_TEST_PASSWORD in server/.env (or your shell) before seeding.");
    console.error("");
    console.error("Example server/.env:");
    console.error("  LOAD_TEST_PASSWORD=change-me-load-test-only");
    console.error("  LOAD_TEST_USER_COUNT=300");
    console.error("");
    console.error("Then run:");
    console.error("  npm run db:seed-load-test-users -- 300");
    console.error("  (note the space: -- then 300, not --300)");
    process.exit(1);
  }
  if (!Number.isFinite(count) || count < 1) {
    console.error("Pass a user count or set LOAD_TEST_USER_COUNT in server/.env.");
    console.error("Usage: npm run db:seed-load-test-users -- 300");
    process.exit(1);
  }

  const pool = new pg.Pool(poolOptions(DATABASE_URL));
  const passwordHash = hashPassword(password);

  try {
    let coachId: string | null = null;
    if (coachUsername) {
      const coachRes = await pool.query<{ id: string }>(
        `SELECT id FROM users WHERE username = $1 AND role = 'coach' LIMIT 1`,
        [coachUsername]
      );
      coachId = coachRes.rows[0]?.id ?? null;
      if (!coachId) {
        console.error(`Coach not found: ${coachUsername}`);
        process.exit(1);
      }
    }

    for (let i = 1; i <= count; i += 1) {
      const username = normalizeUsername(`${prefix}${String(i).padStart(pad, "0")}`);
      const id = slugUserId(username);
      const displayName = `Load Test ${i}`;

      await pool.query(
        `INSERT INTO users (id, username, display_name, password_hash, role)
         VALUES ($1, $2, $3, $4, 'user')
         ON CONFLICT (id) DO UPDATE SET
           username = EXCLUDED.username,
           display_name = EXCLUDED.display_name,
           password_hash = EXCLUDED.password_hash,
           updated_at = NOW()`,
        [id, username, displayName, passwordHash]
      );

      if (coachId) {
        await pool.query(
          `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
           VALUES ($1, $2, 'active', true)
           ON CONFLICT (client_id) DO UPDATE SET
             coach_id = EXCLUDED.coach_id,
             status = 'active',
             coach_manages_plans = EXCLUDED.coach_manages_plans`,
          [coachId, id]
        );
      }
    }

    console.log(
      `Seeded ${count} load test users (${prefix}${String(1).padStart(pad, "0")} … ${prefix}${String(count).padStart(pad, "0")}).`
    );
    if (coachId) {
      console.log(`Linked each user to coach ${coachUsername}.`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

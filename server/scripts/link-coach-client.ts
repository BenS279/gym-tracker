/**
 * Link a coach to a client and enable coach-managed plans (locks member plan editing).
 *
 * Usage:
 *   cd server
 *   npm run db:migrate
 *   npm run db:link-coach-client -- coach ben
 *
 * Optional third arg: true|false for coach_manages_plans (default true)
 */
import "dotenv/config";
import pg from "pg";
import { normalizeUsername } from "../src/lib/user-account.js";
import { poolOptions } from "../src/pool-config.js";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

async function resolveUserId(
  pool: pg.Pool,
  label: string,
  value: string
): Promise<string> {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`${label} is required.`);
  }
  const byUsername = await pool.query<{ id: string }>(
    `SELECT id FROM users WHERE username = $1 LIMIT 1`,
    [normalizeUsername(trimmed)]
  );
  if (byUsername.rows[0]) return byUsername.rows[0].id;

  const byId = await pool.query<{ id: string }>(
    `SELECT id FROM users WHERE id = $1 LIMIT 1`,
    [trimmed]
  );
  if (byId.rows[0]) return byId.rows[0].id;

  throw new Error(`No user found for ${label}: "${trimmed}"`);
}

async function main(): Promise<void> {
  const coachArg = process.argv[2] ?? "";
  const clientArg = process.argv[3] ?? "";
  const managesArg = process.argv[4];
  const coachManagesPlans =
    managesArg === undefined ? true : managesArg === "true" || managesArg === "1";

  if (!coachArg || !clientArg) {
    console.error("Usage: npm run db:link-coach-client -- <coach> <client> [true|false]");
    console.error("  Example: npm run db:link-coach-client -- coach ben");
    process.exit(1);
  }

  const pool = new pg.Pool(poolOptions(DATABASE_URL));
  try {
    const table = await pool.query<{ ok: number }>(
      `SELECT 1 AS ok FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = 'coach_clients' LIMIT 1`
    );
    if (table.rows.length === 0) {
      console.error("Table coach_clients missing. Run: npm run db:migrate");
      process.exit(1);
    }

    const coachId = await resolveUserId(pool, "coach", coachArg);
    const clientId = await resolveUserId(pool, "client", clientArg);

    await pool.query(
      `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
       VALUES ($1, $2, 'active', $3)
       ON CONFLICT (client_id) DO UPDATE SET
         coach_id = EXCLUDED.coach_id,
         status = 'active',
         coach_manages_plans = EXCLUDED.coach_manages_plans`,
      [coachId, clientId, coachManagesPlans]
    );

    if (coachId === clientId) {
      console.log(
        `Linked coach ${coachId} to themselves as a client (coach_manages_plans=${coachManagesPlans})`
      );
    } else {
      console.log(
        `Linked coach ${coachId} → client ${clientId} (coach_manages_plans=${coachManagesPlans})`
      );
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

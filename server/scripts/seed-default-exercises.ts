/**
 * Seed the shared exercise catalog with default bodybuilding/gym movements.
 * Skips names that already exist. Safe to re-run.
 *
 * Requires migration 013 (approval_status on exercise_catalog).
 *
 * Usage:
 *   cd server
 *   npm run db:seed-exercises
 *
 * Production:
 *   $env:DATABASE_URL="postgresql://..."
 *   npm run db:seed-exercises
 */
import "dotenv/config";
import pg from "pg";
import { poolOptions } from "../src/pool-config.js";
import { DEFAULT_EXERCISES } from "./data/default-exercises.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

async function hasApprovalColumn(client: pg.PoolClient): Promise<boolean> {
  const res = await client.query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'exercise_catalog'
       AND column_name = 'approval_status'`
  );
  return Number(res.rows[0]?.c) > 0;
}

async function main(): Promise<void> {
  const pool = new pg.Pool(poolOptions(DATABASE_URL));
  const client = await pool.connect();
  let inserted = 0;
  let skipped = 0;

  try {
    const withApproval = await hasApprovalColumn(client);
    if (!withApproval) {
      console.error(
        "exercise_catalog.approval_status is missing. Run npm run db:migrate first."
      );
      process.exit(1);
    }

    console.log(`Seeding ${DEFAULT_EXERCISES.length} default exercises…\n`);

    for (const ex of DEFAULT_EXERCISES) {
      const exists = await client.query<{ id: number }>(
        `SELECT id FROM exercise_catalog WHERE LOWER(name) = LOWER($1) LIMIT 1`,
        [ex.name]
      );
      if (exists.rows[0]?.id) {
        skipped += 1;
        continue;
      }

      await client.query(
        `INSERT INTO exercise_catalog (
           name, muscle_group, equipment, default_notes, is_bodyweight,
           approval_status, user_id
         ) VALUES ($1, $2, $3, $4, $5, 'approved', NULL)`,
        [
          ex.name.slice(0, 120),
          ex.muscleGroup,
          ex.equipment?.slice(0, 64) ?? null,
          ex.defaultNotes?.slice(0, 500) ?? null,
          ex.isBodyweight === true,
        ]
      );
      inserted += 1;
    }

    console.log(`Done: ${inserted} added, ${skipped} already in database.`);
    console.log(`Total catalog entries attempted: ${DEFAULT_EXERCISES.length}.`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

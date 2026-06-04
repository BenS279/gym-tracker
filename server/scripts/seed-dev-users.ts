/**
 * Apply optional local dev seed users (dev/dev123, ben/ben123).
 *
 * Usage:
 *   cd server
 *   npm run db:seed-dev
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { poolOptions } from "../src/pool-config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_FILE = path.resolve(__dirname, "../../postgres/seed-dev.sql");

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

async function main(): Promise<void> {
  if (!fs.existsSync(SEED_FILE)) {
    throw new Error(`Seed file not found: ${SEED_FILE}`);
  }

  const sql = fs.readFileSync(SEED_FILE, "utf8");
  const pool = new pg.Pool(poolOptions(process.env.DATABASE_URL ?? DATABASE_URL));
  const client = await pool.connect();

  try {
    await client.query(sql);
    console.log("Dev seed users applied (dev/dev123, ben/ben123).");
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

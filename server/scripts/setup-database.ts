/**
 * Apply all postgres/init/*.sql files to DATABASE_URL.
 * Safe to re-run on an existing database (uses IF NOT EXISTS throughout).
 *
 * Usage:
 *   cd server
 *   npm run db:setup
 *
 * Cloud: set DATABASE_URL to your hosted Postgres connection string, then run once.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { poolOptions } from "../src/pool-config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INIT_DIR = path.resolve(__dirname, "../../postgres/init");
const MIGRATIONS_DIR = path.resolve(__dirname, "../../postgres/migrations");

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

function listInitFiles(): string[] {
  if (!fs.existsSync(INIT_DIR)) {
    throw new Error(`Init directory not found: ${INIT_DIR}`);
  }
  return fs
    .readdirSync(INIT_DIR)
    .filter((name) => name.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b));
}

async function applySqlFile(client: pg.PoolClient, filePath: string): Promise<void> {
  const sql = fs.readFileSync(filePath, "utf8");
  await client.query(sql);
}

function listMigrationFiles(): string[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) return [];
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b));
}

async function main(): Promise<void> {
  const files = listInitFiles();
  if (files.length === 0) {
    throw new Error(`No .sql files found in ${INIT_DIR}`);
  }
  const migrations = listMigrationFiles();

  console.log("Gym Tracker — database setup");
  console.log(`Target: ${DATABASE_URL.replace(/:([^:@/]+)@/, ":***@")}`);
  console.log("");

  const pool = new pg.Pool(poolOptions(DATABASE_URL));
  const client = await pool.connect();

  try {
    for (const file of files) {
      const fullPath = path.join(INIT_DIR, file);
      process.stdout.write(`Applying init/${file}... `);
      await applySqlFile(client, fullPath);
      console.log("OK");
    }
    for (const file of migrations) {
      const fullPath = path.join(MIGRATIONS_DIR, file);
      process.stdout.write(`Applying migrations/${file}... `);
      await applySqlFile(client, fullPath);
      console.log("OK");
    }
    console.log("");
    console.log("Database schema is ready.");
    console.log("Next:");
    console.log("  Local dev:  npm run db:seed-dev        (optional test users)");
    console.log("              npm run db:seed-exercises  (shared exercise catalog)");
    console.log("  Production: npm run db:create-user -- <username> <password> \"Display Name\"");
    console.log("              npm run db:seed-exercises  (after db:migrate)");
  } catch (err) {
    console.error("");
    console.error("Setup failed.");
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();

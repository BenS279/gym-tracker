/**
 * Load UK CoFID foods into food_register for instant local search.
 *
 * Usage:
 *   cd server
 *   npm run db:setup          # applies 05-food-register.sql if needed
 *   npm run db:seed-food-register
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(__dirname, "../data/uk-cofid-foods.json");

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

interface CofidRow {
  food_code: string;
  name: string;
  g2?: string | null;
  g?: string | null;
  group?: string | null;
  cals?: number | null;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

async function main(): Promise<void> {
  if (!fs.existsSync(DATA_PATH)) {
    console.error(`Missing ${DATA_PATH}. Download CoFID JSON first.`);
    process.exit(1);
  }

  const rows = JSON.parse(fs.readFileSync(DATA_PATH, "utf8")) as CofidRow[];
  if (!Array.isArray(rows)) {
    throw new Error("Invalid CoFID JSON.");
  }

  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();

  try {
    const countRes = await client.query<{ c: string }>(
      "SELECT COUNT(*)::text AS c FROM food_register"
    );
    const existing = Number(countRes.rows[0]?.c) || 0;
    if (existing >= rows.length * 0.9) {
      console.log(`food_register already seeded (${existing} rows). Skipping.`);
      return;
    }

    console.log(`Seeding ${rows.length} CoFID foods into food_register…`);
    await client.query("BEGIN");
    await client.query("TRUNCATE food_register");

    const prepared = rows
      .map((row) => {
        const name = String(row.name || "").trim().slice(0, 200);
        if (!name || !row.food_code) return null;
        const category = String(row.g2 || row.g || row.group || "Food").slice(0, 80);
        return {
          foodCode: `cofid:${row.food_code}`,
          name,
          category,
          kcal: num(row.cals),
          protein: num(row.protein),
          carbs: num(row.carbs),
          fat: num(row.fat),
          searchText: `${name} ${category}`.toLowerCase(),
        };
      })
      .filter((row): row is NonNullable<typeof row> => row != null);

    const batchSize = 200;
    for (let i = 0; i < prepared.length; i += batchSize) {
      const batch = prepared.slice(i, i + batchSize);
      const values: unknown[] = [];
      const placeholders: string[] = [];

      batch.forEach((row, idx) => {
        const base = idx * 8;
        placeholders.push(
          `($${base + 1}, 'cofid', $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8})`
        );
        values.push(
          row.foodCode,
          row.name,
          row.category,
          row.kcal,
          row.protein,
          row.carbs,
          row.fat,
          row.searchText
        );
      });

      await client.query(
        `INSERT INTO food_register (
           food_code, source, name, category,
           kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, search_text
         ) VALUES ${placeholders.join(", ")}`,
        values
      );
      process.stdout.write(`  ${Math.min(i + batchSize, prepared.length)} / ${prepared.length}\r`);
    }

    await client.query("COMMIT");
    console.log(`\nDone. ${prepared.length} foods ready for instant search.`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

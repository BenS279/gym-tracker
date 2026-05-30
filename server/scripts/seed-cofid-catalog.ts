/**
 * Bulk-add generic UK foods into ingredient_catalog from CoFID JSON.
 * You do not need your own list — macros come from uk-cofid-foods.json.
 *
 * Usage:
 *   cd server
 *   npm run db:seed-cofid-catalog              # ~800 raw/simple generics (recommended)
 *   npm run db:seed-cofid-catalog -- --all     # all ~2900 CoFID rows (includes prepared dishes)
 *   npm run db:seed-cofid-catalog -- --categories "Vegetables,Fruit,Cereals"
 *
 * Skips names that already exist in your database. Safe to re-run.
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

const PREPARED_SKIP =
  /casseroled|takeaway|homemade|coated|battered|deep[\s-]?fried|stir[\s-]?fried|in white sauce|in tomato sauce|in sauce|weighed with bone|meat and skin|with skin and core|recipe|composite|retail samples|assumed/i;

const GENERIC_HINT = /\braw\b|\bdry\b|boiled in unsalted|steamed|microwaved|frozen|fresh|flesh only/i;

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function parseArgs(argv: string[]) {
  const all = argv.includes("--all");
  const categoriesIdx = argv.indexOf("--categories");
  const categories =
    categoriesIdx >= 0 && argv[categoriesIdx + 1]
      ? argv[categoriesIdx + 1].split(",").map((c) => c.trim().toLowerCase()).filter(Boolean)
      : null;
  return { all, categories };
}

function isGenericRow(row: CofidRow): boolean {
  const name = String(row.name || "").trim();
  if (!name || PREPARED_SKIP.test(name)) return false;
  if (num(row.cals) <= 0) return false;
  if (GENERIC_HINT.test(name)) return true;
  const commas = (name.match(/,/g) || []).length;
  return commas <= 1 && name.length <= 48;
}

function matchesCategories(row: CofidRow, categories: string[] | null): boolean {
  if (!categories || categories.length === 0) return true;
  const cat = String(row.g2 || row.g || "").toLowerCase();
  return categories.some((c) => cat.includes(c));
}

async function main(): Promise<void> {
  if (!fs.existsSync(DATA_PATH)) {
    console.error(`Missing ${DATA_PATH}`);
    console.error("CoFID data should ship with the server repo.");
    process.exit(1);
  }

  const { all, categories } = parseArgs(process.argv.slice(2));
  const rows = JSON.parse(fs.readFileSync(DATA_PATH, "utf8")) as CofidRow[];
  if (!Array.isArray(rows)) {
    throw new Error("Invalid CoFID JSON.");
  }

  let candidates = rows.filter((r) => num(r.cals) > 0 && String(r.name || "").trim());
  if (categories) {
    candidates = candidates.filter((r) => matchesCategories(r, categories));
  } else if (!all) {
    candidates = candidates.filter(isGenericRow);
  }

  candidates.sort((a, b) => String(a.name).localeCompare(String(b.name)));

  const mode = all ? "all CoFID" : categories ? `categories: ${categories.join(", ")}` : "generic (raw/simple)";
  console.log(`Importing ${candidates.length} foods (${mode}) into ingredient_catalog…`);

  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();
  let inserted = 0;
  let skipped = 0;

  try {
    for (const row of candidates) {
      const name = String(row.name).trim().slice(0, 120);
      const exists = await client.query<{ id: number }>(
        "SELECT id FROM ingredient_catalog WHERE LOWER(name) = LOWER($1) LIMIT 1",
        [name]
      );
      if (exists.rows[0]?.id) {
        skipped += 1;
        continue;
      }

      await client.query(
        `INSERT INTO ingredient_catalog (
           name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
           track_mode, grams_per_item, item_label
         ) VALUES ($1, $2, $3, $4, $5, 'grams', NULL, NULL)`,
        [
          name,
          round1(num(row.cals)),
          round1(num(row.protein)),
          round1(num(row.carbs)),
          round1(num(row.fat)),
        ]
      );
      inserted += 1;
      if (inserted <= 8 || inserted % 200 === 0) {
        console.log(`added: ${name}`);
      }
    }

    console.log(`\nDone: ${inserted} added, ${skipped} skipped (already in your database).`);
    if (!all && !categories) {
      console.log(
        "Tip: use --all for every CoFID row, or --categories \"Vegetables,Fruit\" to narrow the set."
      );
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

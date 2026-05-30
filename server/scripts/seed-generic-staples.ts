/**
 * Bulk-add generic staple foods (per 100g, weigh on scales).
 * Skips names that already exist. Safe to re-run.
 *
 * Macros are approximate UK reference values for raw/dried forms.
 * Weigh pasta, rice, etc. the same way you log it (usually dry weight before cooking).
 *
 * Usage:
 *   cd server
 *   npm run db:seed-generic-staples
 */
import "dotenv/config";
import pg from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

/** refGrams 100 = macros are per 100g, track by grams */
const STAPLES: {
  name: string;
  kcal: number;
  carbs: number;
  protein: number;
  fat: number;
}[] = [
  { name: "Fusilli Pasta (dry)", kcal: 158, carbs: 31.5, protein: 5.8, fat: 0.4 },
  { name: "Spaghetti (dry)", kcal: 158, carbs: 31.5, protein: 5.8, fat: 0.4 },
  { name: "Pasta (dry)", kcal: 158, carbs: 31.5, protein: 5.8, fat: 0.4 },
  { name: "Peas", kcal: 81, carbs: 14.5, protein: 5.5, fat: 0.6 },
  { name: "Carrots", kcal: 41, carbs: 9.6, protein: 0.5, fat: 0.3 },
  { name: "Banana", kcal: 90, carbs: 20.3, protein: 1.2, fat: 0 },
  { name: "Broccoli", kcal: 34, carbs: 2.6, protein: 4.3, fat: 0.4 },
  { name: "White Rice (dry)", kcal: 157, carbs: 35, protein: 3.3, fat: 0.5 },
  { name: "Brown Rice (dry)", kcal: 166, carbs: 33.2, protein: 3.9, fat: 1.8 },
  { name: "Potatoes", kcal: 86, carbs: 19.6, protein: 1.7, fat: 0.1 },
  { name: "Onion", kcal: 41, carbs: 9.5, protein: 1.2, fat: 0.1 },
  { name: "Apple", kcal: 52, carbs: 11.8, protein: 0.3, fat: 0.1 },
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

async function main(): Promise<void> {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();
  let inserted = 0;
  let skipped = 0;

  try {
    for (const food of STAPLES) {
      const exists = await client.query<{ id: number }>(
        "SELECT id FROM ingredient_catalog WHERE LOWER(name) = LOWER($1) LIMIT 1",
        [food.name]
      );
      if (exists.rows[0]?.id) {
        skipped += 1;
        console.log(`skip (exists): ${food.name}`);
        continue;
      }

      await client.query(
        `INSERT INTO ingredient_catalog (
           name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
           track_mode, grams_per_item, item_label
         ) VALUES ($1, $2, $3, $4, $5, 'grams', NULL, NULL)`,
        [
          food.name.slice(0, 120),
          round1(food.kcal),
          round1(food.protein),
          round1(food.carbs),
          round1(food.fat),
        ]
      );
      inserted += 1;
      console.log(`added: ${food.name} (per 100g)`);
    }
    console.log(`\nDone: ${inserted} added, ${skipped} already in database.`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

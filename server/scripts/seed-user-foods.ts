/**
 * Bulk-add personal foods to ingredient_catalog (skips names that already exist).
 *
 * Usage:
 *   cd server
 *   npx tsx scripts/seed-user-foods.ts
 */
import "dotenv/config";
import pg from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

type TrackMode = "grams" | "items";

interface FoodEntry {
  name: string;
  refGrams: number;
  kcal: number;
  carbs: number;
  protein: number;
  fat: number;
  /** When refGrams < 100 and macros are for multiple pieces (e.g. 2 medallions). */
  portionPieces?: number;
  itemLabel?: string;
  /** Grams per single item when refGrams is a piece count (1 or 2), not literal grams. */
  gramsPerItem?: number;
}

const FOODS: FoodEntry[] = [
  { name: "Chicken Breast", refGrams: 100, kcal: 114, carbs: 0, protein: 24.2, fat: 2 },
  { name: "Mince 5% Fat", refGrams: 100, kcal: 165, carbs: 0, protein: 21.9, fat: 4.9 },
  { name: "Princes Tuna", refGrams: 100, kcal: 99, carbs: 0, protein: 23.5, fat: 0.5 },
  { name: "Per4m Protein Powder", refGrams: 100, kcal: 340, carbs: 9.9, protein: 70, fat: 2.4 },
  {
    name: "Tesco Bacon Medallions",
    refGrams: 2,
    kcal: 72,
    carbs: 0,
    protein: 11.8,
    fat: 2.5,
    portionPieces: 2,
    gramsPerItem: 17,
    itemLabel: "medallion",
  },
  {
    name: "Mattessons Turkey Rashers",
    refGrams: 1,
    kcal: 29,
    carbs: 0,
    protein: 5.8,
    fat: 0.5,
    gramsPerItem: 12,
    itemLabel: "rasher",
  },
  { name: "Tesco King Prawns", refGrams: 100, kcal: 80, carbs: 0, protein: 18.4, fat: 0.5 },
  {
    name: "Tesco Brioche Buns",
    refGrams: 1,
    kcal: 172,
    carbs: 29.9,
    protein: 5.2,
    fat: 2.9,
    gramsPerItem: 58,
    itemLabel: "bun",
  },
  {
    name: "Tesco Pitta Bread",
    refGrams: 1,
    kcal: 145,
    carbs: 28.8,
    protein: 5.4,
    fat: 0.4,
    gramsPerItem: 58,
    itemLabel: "pitta",
  },
  {
    name: "Tesco English Muffin",
    refGrams: 1,
    kcal: 172,
    carbs: 30.6,
    protein: 8.2,
    fat: 1.2,
    gramsPerItem: 57,
    itemLabel: "muffin",
  },
  {
    name: "Tesco White Tortilla Wraps",
    refGrams: 1,
    kcal: 173,
    carbs: 30.3,
    protein: 5,
    fat: 3.1,
    gramsPerItem: 45,
    itemLabel: "wrap",
  },
  { name: "Tesco Clear Honey", refGrams: 100, kcal: 331, carbs: 82.4, protein: 0.3, fat: 0 },
  { name: "Pasta", refGrams: 100, kcal: 158, carbs: 31.5, protein: 5.8, fat: 0.4 },
  { name: "Uncle Bens Packet Rice", refGrams: 100, kcal: 159, carbs: 29, protein: 3.8, fat: 3 },
  { name: "Quaker Rolled Oats", refGrams: 100, kcal: 375, carbs: 60, protein: 11, fat: 8 },
  { name: "Almond milk", refGrams: 100, kcal: 15, carbs: 0, protein: 0, fat: 1 },
  { name: "CarbX Powder", refGrams: 100, kcal: 392, carbs: 100, protein: 0, fat: 0 },
  { name: "Coco Pops", refGrams: 100, kcal: 386, carbs: 84, protein: 6.3, fat: 1.9 },
  { name: "Skimmed Milk", refGrams: 100, kcal: 35, carbs: 5, protein: 3.6, fat: 0.1 },
  {
    name: "Hellman's Lighter than Light Mayo",
    refGrams: 100,
    kcal: 98,
    carbs: 9.4,
    protein: 0.7,
    fat: 6,
  },
  {
    name: "Tuna Pasta Bake Mix",
    refGrams: 1,
    kcal: 118,
    carbs: 16,
    protein: 2.2,
    fat: 7.6,
    gramsPerItem: 50,
    itemLabel: "serving",
  },
  {
    name: "Tesco 50% Reduced Fat Cheese",
    refGrams: 100,
    kcal: 250,
    carbs: 2.1,
    protein: 29.4,
    fat: 13.7,
  },
  {
    name: "Tesco Ready Salted Crisps",
    refGrams: 1,
    kcal: 135,
    carbs: 13.1,
    protein: 1.4,
    fat: 8.3,
    gramsPerItem: 25,
    itemLabel: "bag",
  },
  { name: "Red Pepper", refGrams: 100, kcal: 24, carbs: 4.3, protein: 0, fat: 0 },
  { name: "Tesco Green Grapes", refGrams: 100, kcal: 67, carbs: 15.2, protein: 0, fat: 0 },
  { name: "Banana", refGrams: 100, kcal: 90, carbs: 20.3, protein: 1.2, fat: 0 },
  { name: "Iceburg Lettuce", refGrams: 100, kcal: 14, carbs: 0, protein: 0, fat: 0 },
  {
    name: "LowFat Sour Cream & Chive Dip",
    refGrams: 100,
    kcal: 140,
    carbs: 6.9,
    protein: 3.8,
    fat: 10.7,
  },
  {
    name: "Squares Bar",
    refGrams: 1,
    kcal: 120,
    carbs: 21,
    protein: 0.8,
    fat: 3.4,
    gramsPerItem: 36,
    itemLabel: "bar",
  },
  { name: "Lindt 70% Dark Choc", refGrams: 100, kcal: 566, carbs: 34, protein: 9.5, fat: 41 },
  { name: "Sweet Potato", refGrams: 100, kcal: 98, carbs: 21.3, protein: 1.2, fat: 0.3 },
  { name: "Lettuce and Cucumber", refGrams: 100, kcal: 25, carbs: 0, protein: 0, fat: 0 },
  {
    name: "Skyr Fat Free Yogurt Strawberry",
    refGrams: 100,
    kcal: 69,
    carbs: 7.4,
    protein: 8.8,
    fat: 0.2,
  },
  { name: "Strawberries", refGrams: 100, kcal: 33, carbs: 6.1, protein: 0.6, fat: 0.5 },
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function toCatalogRow(entry: FoodEntry): {
  name: string;
  trackMode: TrackMode;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  gramsPerItem: number | null;
  itemLabel: string | null;
} {
  if (entry.refGrams >= 100) {
    return {
      name: entry.name,
      trackMode: "grams",
      kcalPer100g: round1(entry.kcal),
      proteinPer100g: round1(entry.protein),
      carbsPer100g: round1(entry.carbs),
      fatPer100g: round1(entry.fat),
      gramsPerItem: null,
      itemLabel: null,
    };
  }

  const pieces = entry.portionPieces ?? 1;
  const gramsPerItem = entry.gramsPerItem ?? entry.refGrams;
  const perPiece = (macro: number) => macro / pieces;
  const servingGrams = gramsPerItem;

  return {
    name: entry.name,
    trackMode: "items",
    kcalPer100g: round1((perPiece(entry.kcal) / servingGrams) * 100),
    proteinPer100g: round1((perPiece(entry.protein) / servingGrams) * 100),
    carbsPer100g: round1((perPiece(entry.carbs) / servingGrams) * 100),
    fatPer100g: round1((perPiece(entry.fat) / servingGrams) * 100),
    gramsPerItem: servingGrams,
    itemLabel: (entry.itemLabel || "item").slice(0, 40),
  };
}

async function main(): Promise<void> {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();

  let inserted = 0;
  let skipped = 0;

  try {
    for (const entry of FOODS) {
      const row = toCatalogRow(entry);
      const exists = await client.query<{ id: number }>(
        "SELECT id FROM ingredient_catalog WHERE LOWER(name) = LOWER($1) LIMIT 1",
        [row.name]
      );
      if (exists.rows[0]?.id) {
        skipped += 1;
        console.log(`skip (exists): ${row.name}`);
        continue;
      }

      await client.query(
        `INSERT INTO ingredient_catalog (
           name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
           track_mode, grams_per_item, item_label
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          row.name.slice(0, 120),
          row.kcalPer100g,
          row.proteinPer100g,
          row.carbsPer100g,
          row.fatPer100g,
          row.trackMode,
          row.gramsPerItem,
          row.itemLabel,
        ]
      );
      inserted += 1;
      const serving =
        row.trackMode === "items"
          ? ` · ${row.gramsPerItem}g per ${row.itemLabel}`
          : " · per 100g";
      console.log(`added: ${row.name}${serving}`);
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

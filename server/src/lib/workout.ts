import { query } from "../db.js";

export type WeightUnit = "kg" | "lbs";
export type BodyweightUnit = "kg" | "lbs" | "stone";
export type SessionStatus = "in_progress" | "completed" | "abandoned";
export type DayType = "workout" | "rest";

const LBS_PER_KG = 2.2046226218;
const KG_PER_LB = 1 / LBS_PER_KG;

export function normalizeBodyweightUnit(value: unknown): BodyweightUnit {
  if (value === "lbs") return "lbs";
  if (value === "stone") return "stone";
  return "kg";
}

export function kgToDisplay(kg: number | null, unit: WeightUnit): number | null {
  if (kg == null || Number.isNaN(Number(kg))) return null;
  return unit === "lbs" ? Math.round(Number(kg) * LBS_PER_KG * 10) / 10 : Number(kg);
}

export function displayToKg(value: number | null, unit: WeightUnit): number | null {
  if (value == null || Number.isNaN(Number(value))) return null;
  return unit === "lbs"
    ? Math.round(Number(value) * KG_PER_LB * 100) / 100
    : Number(value);
}

export async function getWeightUnit(userId: string): Promise<WeightUnit> {
  const res = await query<{ weight_unit: string }>(
    `SELECT weight_unit FROM workout_preferences WHERE user_id = $1`,
    [userId]
  );
  const u = res.rows[0]?.weight_unit;
  return u === "lbs" ? "lbs" : "kg";
}

export async function ensurePreferencesRow(userId: string) {
  await query(
    `INSERT INTO workout_preferences (user_id) VALUES ($1)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
}

/** Build display text from per-set rep values, e.g. "8-12 / 10-15". */
export function repRangeTextFromSets(
  sets: Array<{ repMin: number; repMax: number }>
): string {
  if (!sets.length) return "";
  const groups: string[] = [];
  let i = 0;
  while (i < sets.length) {
    const { repMin, repMax } = sets[i]!;
    let j = i + 1;
    while (j < sets.length && sets[j]!.repMin === repMin && sets[j]!.repMax === repMax) {
      j++;
    }
    groups.push(repMin === repMax ? `${repMin}` : `${repMin}-${repMax}`);
    i = j;
  }
  return groups.join(" / ");
}

export function displayProgramRepRange(ex: {
  sets: Array<{ repMin: number; repMax: number }>;
}): string {
  return repRangeTextFromSets(ex.sets) || "8-12";
}

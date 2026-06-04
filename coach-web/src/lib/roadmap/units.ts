/** Canonical storage is always kilograms in the database. */

export type WeightUnit = "kg" | "lbs";
export type BodyweightUnit = "kg" | "lbs" | "stone";

const KG_PER_LB = 0.45359237;
const LBS_PER_KG = 1 / KG_PER_LB;
const KG_PER_STONE = 6.35029318;

export const WEIGHT_UNIT_OPTIONS: { value: WeightUnit; label: string }[] = [
  { value: "kg", label: "Kilograms (kg)" },
  { value: "lbs", label: "Pounds (lbs)" },
];

export const BODYWEIGHT_UNIT_OPTIONS: { value: BodyweightUnit; label: string }[] = [
  { value: "kg", label: "Kilograms (kg)" },
  { value: "lbs", label: "Pounds (lbs)" },
  { value: "stone", label: "Stone (st)" },
];

export function normalizeWeightUnit(value: unknown): WeightUnit {
  return value === "lbs" ? "lbs" : "kg";
}

export function normalizeBodyweightUnit(value: unknown): BodyweightUnit {
  if (value === "lbs") return "lbs";
  if (value === "stone") return "stone";
  return "kg";
}

export function weightUnitLabel(unit: WeightUnit): string {
  return unit;
}

export function bodyweightUnitLabel(unit: BodyweightUnit): string {
  if (unit === "stone") return "st";
  return unit;
}

export function bodyweightFieldLabel(unit: BodyweightUnit): string {
  return `Bodyweight (${bodyweightUnitLabel(unit)})`;
}

export function bodyweightPlaceholder(unit: BodyweightUnit): string {
  if (unit === "lbs") return "e.g. 184";
  if (unit === "stone") return "e.g. 13.1";
  return "e.g. 83.4";
}

function roundDisplay(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function kgToLiftDisplay(kg: number | null, unit: WeightUnit): number | null {
  if (kg == null || Number.isNaN(Number(kg))) return null;
  return unit === "lbs" ? roundDisplay(Number(kg) * LBS_PER_KG) : roundDisplay(Number(kg));
}

export function liftDisplayToKg(value: number | null, unit: WeightUnit): number | null {
  if (value == null || Number.isNaN(Number(value))) return null;
  return unit === "lbs"
    ? roundDisplay(Number(value) * KG_PER_LB, 2)
    : roundDisplay(Number(value), 2);
}

export function kgToBodyweightDisplay(
  kg: number | null,
  unit: BodyweightUnit
): number | null {
  if (kg == null || Number.isNaN(Number(kg))) return null;
  const n = Number(kg);
  if (unit === "lbs") return roundDisplay(n * LBS_PER_KG);
  if (unit === "stone") return roundDisplay(n / KG_PER_STONE);
  return roundDisplay(n);
}

export function bodyweightDisplayToKg(
  value: number | null,
  unit: BodyweightUnit
): number | null {
  if (value == null || Number.isNaN(Number(value))) return null;
  const n = Number(value);
  if (unit === "lbs") return roundDisplay(n * KG_PER_LB, 2);
  if (unit === "stone") return roundDisplay(n * KG_PER_STONE, 2);
  return roundDisplay(n, 2);
}

export function formatLiftWeightFromKg(kg: number | null, unit: WeightUnit): string {
  if (kg == null || !Number.isFinite(Number(kg))) return "—";
  const display = kgToLiftDisplay(Number(kg), unit);
  return display == null ? "—" : `${display} ${weightUnitLabel(unit)}`;
}

export function formatBodyweightFromKg(kg: number | null, unit: BodyweightUnit): string {
  if (kg == null || !Number.isFinite(Number(kg))) return "—";
  const display = kgToBodyweightDisplay(Number(kg), unit);
  return display == null ? "—" : `${display} ${bodyweightUnitLabel(unit)}`;
}

export function formatBodyweightDeltaFromKg(deltaKg: number, unit: BodyweightUnit): string {
  if (Math.abs(deltaKg) < 0.05) return `0.0 ${bodyweightUnitLabel(unit)}`;
  const display = kgToBodyweightDisplay(Math.abs(deltaKg), unit);
  if (display == null) return "—";
  const sign = deltaKg > 0 ? "+" : "-";
  return `${sign}${display} ${bodyweightUnitLabel(unit)}`;
}

export function formatBodyweightPercentChange(
  currentKg: number | null,
  previousKg: number | null
): string {
  if (currentKg == null || previousKg == null) return "—";
  const deltaKg = currentKg - previousKg;
  if (Math.abs(deltaKg) < 0.05) return "0.0%";
  const pct = previousKg !== 0 ? (deltaKg / previousKg) * 100 : 0;
  return `${pct > 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

/** @deprecated use weightUnitLabel */
export function weightLabel(unit: WeightUnit): string {
  return weightUnitLabel(unit);
}

import type { PedBloodworkHormones } from "./pedTracker";

export type PedHormoneKey = keyof PedBloodworkHormones;

export type PedHormoneUnits = Partial<Record<PedHormoneKey, string>>;

interface UnitOption {
  id: string;
  label: string;
  toCanonical: (value: number) => number;
  fromCanonical: (value: number) => number;
}

export interface HormoneUnitConfig {
  canonicalUnit: string;
  options: UnitOption[];
}

export const HORMONE_UNIT_CONFIG: Record<PedHormoneKey, HormoneUnitConfig> = {
  totalTestosterone: {
    canonicalUnit: "ng/dL",
    options: [
      { id: "ng/dL", label: "ng/dL", toCanonical: (v) => v, fromCanonical: (v) => v },
      {
        id: "nmol/L",
        label: "nmol/L",
        toCanonical: (v) => v * 28.845,
        fromCanonical: (v) => v / 28.845,
      },
      {
        id: "pmol/L",
        label: "pmol/L",
        toCanonical: (v) => v * 0.028845,
        fromCanonical: (v) => v / 0.028845,
      },
    ],
  },
  freeTestosterone: {
    canonicalUnit: "pg/mL",
    options: [
      { id: "pg/mL", label: "pg/mL", toCanonical: (v) => v, fromCanonical: (v) => v },
      {
        id: "nmol/L",
        label: "nmol/L",
        toCanonical: (v) => v * 288.4,
        fromCanonical: (v) => v / 288.4,
      },
      {
        id: "pmol/L",
        label: "pmol/L",
        toCanonical: (v) => v * 0.2884,
        fromCanonical: (v) => v / 0.2884,
      },
      {
        id: "IU/L",
        label: "IU/L",
        toCanonical: (v) => v * 10.01,
        fromCanonical: (v) => v / 10.01,
      },
    ],
  },
  estradiol: {
    canonicalUnit: "pg/mL",
    options: [
      { id: "pg/mL", label: "pg/mL", toCanonical: (v) => v, fromCanonical: (v) => v },
      {
        id: "pmol/L",
        label: "pmol/L",
        toCanonical: (v) => v / 3.671,
        fromCanonical: (v) => v * 3.671,
      },
    ],
  },
  prolactin: {
    canonicalUnit: "ng/mL",
    options: [
      { id: "ng/mL", label: "ng/mL", toCanonical: (v) => v, fromCanonical: (v) => v },
      {
        id: "mIU/L",
        label: "mIU/L",
        toCanonical: (v) => v / 21.2,
        fromCanonical: (v) => v * 21.2,
      },
      {
        id: "IU/L",
        label: "IU/L",
        toCanonical: (v) => v / 21.2,
        fromCanonical: (v) => v * 21.2,
      },
    ],
  },
  shbg: {
    canonicalUnit: "nmol/L",
    options: [
      { id: "nmol/L", label: "nmol/L", toCanonical: (v) => v, fromCanonical: (v) => v },
      {
        id: "µg/dL",
        label: "µg/dL",
        toCanonical: (v) => v * 1.14,
        fromCanonical: (v) => v / 1.14,
      },
    ],
  },
  lh: {
    canonicalUnit: "mIU/mL",
    options: [
      { id: "mIU/mL", label: "mIU/mL", toCanonical: (v) => v, fromCanonical: (v) => v },
      { id: "IU/L", label: "IU/L", toCanonical: (v) => v, fromCanonical: (v) => v },
    ],
  },
  fsh: {
    canonicalUnit: "mIU/mL",
    options: [
      { id: "mIU/mL", label: "mIU/mL", toCanonical: (v) => v, fromCanonical: (v) => v },
      { id: "IU/L", label: "IU/L", toCanonical: (v) => v, fromCanonical: (v) => v },
    ],
  },
  igf1: {
    canonicalUnit: "ng/mL",
    options: [
      { id: "ng/mL", label: "ng/mL", toCanonical: (v) => v, fromCanonical: (v) => v },
      {
        id: "nmol/L",
        label: "nmol/L",
        toCanonical: (v) => v * 7.65,
        fromCanonical: (v) => v / 7.65,
      },
      {
        id: "pmol/L",
        label: "pmol/L",
        toCanonical: (v) => v * 0.00765,
        fromCanonical: (v) => v / 0.00765,
      },
    ],
  },
};

export const PED_HORMONE_KEYS = Object.keys(HORMONE_UNIT_CONFIG) as PedHormoneKey[];

export const HORMONE_VALUE_DECIMALS = 3;

export function roundHormoneValue(value: number): number {
  const factor = 10 ** HORMONE_VALUE_DECIMALS;
  return Math.round(value * factor) / factor;
}

export function defaultHormoneUnit(key: PedHormoneKey): string {
  return HORMONE_UNIT_CONFIG[key].canonicalUnit;
}

export function resolveHormoneUnit(key: PedHormoneKey, unit: string | undefined): string {
  const config = HORMONE_UNIT_CONFIG[key];
  if (unit && config.options.some((option) => option.id === unit)) {
    return unit;
  }
  return config.canonicalUnit;
}

export function normalizeHormoneUnits(raw: unknown): PedHormoneUnits {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const row = raw as Record<string, unknown>;
  const out: PedHormoneUnits = {};
  for (const key of PED_HORMONE_KEYS) {
    const unit = row[key];
    if (typeof unit === "string" && unit.trim()) {
      out[key] = resolveHormoneUnit(key, unit.trim());
    }
  }
  return out;
}

export function toCanonicalHormoneValue(
  key: PedHormoneKey,
  value: number,
  unit: string | undefined
): number {
  const resolved = resolveHormoneUnit(key, unit);
  const option = HORMONE_UNIT_CONFIG[key].options.find((row) => row.id === resolved);
  return roundHormoneValue(option ? option.toCanonical(value) : value);
}

export function fromCanonicalHormoneValue(
  key: PedHormoneKey,
  value: number,
  unit: string | undefined
): number {
  const resolved = resolveHormoneUnit(key, unit);
  const option = HORMONE_UNIT_CONFIG[key].options.find((row) => row.id === resolved);
  return roundHormoneValue(option ? option.fromCanonical(value) : value);
}

export function convertHormonesToCanonical(
  hormones: Partial<PedBloodworkHormones>,
  units: PedHormoneUnits
): PedBloodworkHormones {
  const out = {} as PedBloodworkHormones;
  for (const key of PED_HORMONE_KEYS) {
    const value = hormones[key];
    out[key] =
      value == null
        ? null
        : toCanonicalHormoneValue(key, value, units[key] ?? defaultHormoneUnit(key));
  }
  return out;
}

export function convertHormonesFromCanonical(
  hormones: PedBloodworkHormones,
  units: PedHormoneUnits
): PedBloodworkHormones {
  const out = {} as PedBloodworkHormones;
  for (const key of PED_HORMONE_KEYS) {
    const value = hormones[key];
    out[key] =
      value == null
        ? null
        : fromCanonicalHormoneValue(key, value, units[key] ?? defaultHormoneUnit(key));
  }
  return out;
}

export function emptyHormoneUnits(): PedHormoneUnits {
  return {};
}

export function canonicalUnitLabel(key: PedHormoneKey): string {
  return HORMONE_UNIT_CONFIG[key].canonicalUnit;
}

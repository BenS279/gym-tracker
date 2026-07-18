export type PedCompoundId =
  | "testosterone"
  | "anavar"
  | "masteron"
  | "primo"
  | "hgh";

export interface PedCompoundDefinition {
  id: PedCompoundId;
  name: string;
  doseUnit: "mg_week" | "mg_day" | "iu_day";
  route: "injectable" | "oral" | "subcutaneous";
  recommended: {
    min: number;
    max: number;
    typical: number;
    note: string;
  };
  halfLifeDays: number;
}

export interface PedCompoundDose {
  compoundId: PedCompoundId;
  dose: number;
}

export interface PedBloodworkHormones {
  totalTestosterone: number | null;
  freeTestosterone: number | null;
  estradiol: number | null;
  prolactin: number | null;
  shbg: number | null;
  lh: number | null;
  fsh: number | null;
  igf1: number | null;
}

export interface PedBloodworkEntry {
  id: string | null;
  date: string;
  entryName: string | null;
  labName: string | null;
  bloodworkPhoto: string | null;
  hormones: PedBloodworkHormones;
  hormoneUnits: Partial<Record<keyof PedBloodworkHormones, string>>;
  bodyFatPercent: number | null;
  compounds: PedCompoundDose[];
  pinsPerWeek: number | null;
  notes: string | null;
}

export interface HormoneEstimate {
  value: number | null;
  delta: number | null;
  unit: string;
  confidence: "low" | "medium" | "high";
  note: string;
}

export interface PedCompoundResponseInsight {
  compoundId: PedCompoundId;
  compoundName: string;
  hormoneKey: keyof PedBloodworkHormones;
  hormoneLabel: string;
  unit: string;
  doseUnit: string;
  perUnitEffect: number | null;
  samples: number;
  confidence: HormoneEstimate["confidence"];
  source: "personal" | "typical";
}

export interface PedCompareEntrySummary {
  id: string;
  title: string;
  date: string;
  bodyFatPercent: number | null;
  compoundsLabel: string;
}

export interface PedSoftAlert {
  level: "info" | "caution";
  message: string;
  hormoneKey?: keyof PedBloodworkHormones;
}

export type PedRangeStatus = "low" | "normal" | "high" | "unknown";

export interface PedCompareResult {
  entryA: PedCompareEntrySummary;
  entryB: PedCompareEntrySummary;
  hormoneDiffs: Array<{
    key: keyof PedBloodworkHormones;
    label: string;
    unit: string;
    valueA: number | null;
    valueB: number | null;
    delta: number | null;
    percentDelta: number | null;
    referenceLabel: string;
    rangeA: PedRangeStatus;
    rangeB: PedRangeStatus;
  }>;
  bodyFatDelta: number | null;
  alerts: PedSoftAlert[];
}

export interface PedPlanScenario {
  plannedCompounds: PedCompoundDose[];
  pinsPerWeek: number | null;
  bodyFatPercent: number | null;
}

export interface PedPlanEstimate {
  entriesAnalyzed: number;
  compoundEntriesUsed: number;
  patternMatchesUsed: number;
  scenario: PedPlanScenario;
  estimates: Record<keyof PedBloodworkHormones, HormoneEstimate>;
  responseInsights: PedCompoundResponseInsight[];
  recommendations: Array<{
    compoundId: PedCompoundId;
    name: string;
    recommended: PedCompoundDefinition["recommended"];
    withinRange: boolean;
    plannedDose: number;
  }>;
  warnings: string[];
  disclaimer: string;
}

export const EMPTY_HORMONES: PedBloodworkHormones = {
  totalTestosterone: null,
  freeTestosterone: null,
  estradiol: null,
  prolactin: null,
  shbg: null,
  lh: null,
  fsh: null,
  igf1: null,
};

export const HORMONE_FIELDS: Array<{
  key: keyof PedBloodworkHormones;
  label: string;
  unit: string;
}> = [
  { key: "totalTestosterone", label: "Total testosterone", unit: "ng/dL" },
  { key: "freeTestosterone", label: "Free testosterone", unit: "pg/mL" },
  { key: "estradiol", label: "Estradiol (E2)", unit: "pg/mL" },
  { key: "prolactin", label: "Prolactin", unit: "ng/mL" },
  { key: "shbg", label: "SHBG", unit: "nmol/L" },
  { key: "lh", label: "LH", unit: "mIU/mL" },
  { key: "fsh", label: "FSH", unit: "mIU/mL" },
  { key: "igf1", label: "IGF-1", unit: "ng/mL" },
];

export function doseUnitLabel(unit: PedCompoundDefinition["doseUnit"]): string {
  if (unit === "mg_day") return "mg/day";
  if (unit === "iu_day") return "IU/day";
  return "mg/week";
}

export function emptyPedEntry(date: string): PedBloodworkEntry {
  return {
    id: null,
    date,
    entryName: null,
    labName: null,
    bloodworkPhoto: null,
    hormones: { ...EMPTY_HORMONES },
    hormoneUnits: {},
    bodyFatPercent: null,
    compounds: [],
    pinsPerWeek: null,
    notes: null,
  };
}

export function entryDisplayTitle(entry: Pick<PedBloodworkEntry, "date" | "entryName">): string {
  const name = entry.entryName?.trim();
  return name ? `${name} · ${entry.date}` : entry.date;
}

export function isPartialDecimalInput(text: string): boolean {
  const normalized = text.trim().replace(",", ".");
  return normalized === "." || /^\d+\.$/.test(normalized);
}

export function parseDecimalInput(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(",", ".");
  if (normalized === ".") return null;
  if (normalized.endsWith(".")) {
    const prefix = normalized.slice(0, -1);
    if (!prefix) return null;
    const n = Number(prefix);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 1000) / 1000;
}

export function formatDelta(delta: number | null): string {
  if (delta == null) return "—";
  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${delta}`;
}

export function formatValue(value: number | null, unit: string): string {
  if (value == null) return "—";
  return `${value} ${unit}`;
}

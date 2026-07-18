/** Educational compound profiles for trend estimation — not medical advice. */

import {
  buildHormoneCompareRows,
  softAlertsForCompare,
  type PedRangeStatus,
  type PedSoftAlert,
} from "./ped-reference-ranges.js";
import {
  canonicalUnitLabel,
  roundHormoneValue,
  type PedHormoneKey,
} from "./ped-hormone-units.js";

export type PedCompoundId =
  | "testosterone"
  | "anavar"
  | "masteron"
  | "primo"
  | "hgh";

export interface PedCompoundDefinition {
  id: PedCompoundId;
  name: string;
  /** Primary dose unit shown in the UI. */
  doseUnit: "mg_week" | "mg_day" | "iu_day";
  route: "injectable" | "oral" | "subcutaneous";
  recommended: {
    min: number;
    max: number;
    typical: number;
    note: string;
  };
  /** Half-life in days — used for pinning guidance. */
  halfLifeDays: number;
}

export const PED_COMPOUND_DEFINITIONS: PedCompoundDefinition[] = [
  {
    id: "testosterone",
    name: "Testosterone",
    doseUnit: "mg_week",
    route: "injectable",
    recommended: {
      min: 100,
      max: 500,
      typical: 250,
      note: "TRT often 100–200 mg/week; performance doses commonly 250–500 mg/week.",
    },
    halfLifeDays: 4.5,
  },
  {
    id: "anavar",
    name: "Anavar (Oxandrolone)",
    doseUnit: "mg_day",
    route: "oral",
    recommended: {
      min: 20,
      max: 80,
      typical: 40,
      note: "Often 20–50 mg/day for men; higher doses increase liver load and suppression.",
    },
    halfLifeDays: 0.4,
  },
  {
    id: "masteron",
    name: "Masteron (Drostanolone)",
    doseUnit: "mg_week",
    route: "injectable",
    recommended: {
      min: 200,
      max: 400,
      typical: 300,
      note: "Commonly 200–400 mg/week; mild anti-estrogenic effect.",
    },
    halfLifeDays: 2,
  },
  {
    id: "primo",
    name: "Primobolan (Methenolone)",
    doseUnit: "mg_week",
    route: "injectable",
    recommended: {
      min: 300,
      max: 600,
      typical: 400,
      note: "Often 300–600 mg/week; low aromatization.",
    },
    halfLifeDays: 5,
  },
  {
    id: "hgh",
    name: "HGH",
    doseUnit: "iu_day",
    route: "subcutaneous",
    recommended: {
      min: 2,
      max: 6,
      typical: 3,
      note: "Commonly 2–4 IU/day; does not directly raise testosterone on labs.",
    },
    halfLifeDays: 0.2,
  },
];

export const PED_COMPOUND_BY_ID = new Map(
  PED_COMPOUND_DEFINITIONS.map((compound) => [compound.id, compound])
);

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
  hormoneKey: PedHormoneKey;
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

export interface PedCompareResult {
  entryA: PedCompareEntrySummary;
  entryB: PedCompareEntrySummary;
  hormoneDiffs: Array<{
    key: PedHormoneKey;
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

const EMPTY_HORMONES: PedBloodworkHormones = {
  totalTestosterone: null,
  freeTestosterone: null,
  estradiol: null,
  prolactin: null,
  shbg: null,
  lh: null,
  fsh: null,
  igf1: null,
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

const HORMONE_LABELS: Record<PedHormoneKey, string> = {
  totalTestosterone: "Total testosterone",
  freeTestosterone: "Free testosterone",
  estradiol: "Estradiol (E2)",
  prolactin: "Prolactin",
  shbg: "SHBG",
  lh: "LH",
  fsh: "FSH",
  igf1: "IGF-1",
};

const LINEAR_HORMONE_KEYS: PedHormoneKey[] = [
  "totalTestosterone",
  "freeTestosterone",
  "estradiol",
  "prolactin",
  "shbg",
  "igf1",
];

const GENERIC_LINEAR_RATES: Record<
  PedCompoundId,
  Partial<Record<PedHormoneKey, number>>
> = {
  testosterone: {
    totalTestosterone: 7.5,
    freeTestosterone: 0.1125,
    estradiol: 0.35,
    prolactin: 0.015,
  },
  anavar: {
    totalTestosterone: -4,
    freeTestosterone: -0.05,
    shbg: 0.15,
  },
  masteron: { estradiol: -0.08, shbg: 0.05 },
  primo: { estradiol: 0.02, shbg: 0.08 },
  hgh: { igf1: 35 },
};

function entryTitle(entry: Pick<PedBloodworkEntry, "date" | "entryName">): string {
  const name = entry.entryName?.trim();
  return name ? `${name} · ${entry.date}` : entry.date;
}

function formatCompoundStack(compounds: PedCompoundDose[]): string {
  return (
    compounds
      .map((item) => {
        const def = PED_COMPOUND_BY_ID.get(item.compoundId);
        const unit =
          def?.doseUnit === "mg_day"
            ? "mg/day"
            : def?.doseUnit === "iu_day"
              ? "IU/day"
              : "mg/week";
        return `${def?.name ?? item.compoundId} ${item.dose} ${unit}`;
      })
      .join(" · ") || "None logged"
  );
}

function getCompoundDose(entry: PedBloodworkEntry, compoundId: PedCompoundId): number {
  return entry.compounds.find((item) => item.compoundId === compoundId)?.dose ?? 0;
}

function doseTolerance(compoundId: PedCompoundId): number {
  const def = PED_COMPOUND_BY_ID.get(compoundId);
  if (!def) return 5;
  if (def.doseUnit === "mg_day") return 2;
  if (def.doseUnit === "iu_day") return 0.5;
  return 25;
}

function dosesStable(a: number, b: number, tolerance: number): boolean {
  return Math.abs(a - b) <= tolerance;
}

function pairHasIsolatedCompoundChange(
  earlier: PedBloodworkEntry,
  later: PedBloodworkEntry,
  compoundId: PedCompoundId
): boolean {
  const doseEarlier = getCompoundDose(earlier, compoundId);
  const doseLater = getCompoundDose(later, compoundId);
  if (Math.abs(doseLater - doseEarlier) < 1) return false;

  for (const def of PED_COMPOUND_DEFINITIONS) {
    if (def.id === compoundId) continue;
    if (
      !dosesStable(
        getCompoundDose(earlier, def.id),
        getCompoundDose(later, def.id),
        doseTolerance(def.id)
      )
    ) {
      return false;
    }
  }
  return true;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function sortEntriesChronologically(entries: PedBloodworkEntry[]): PedBloodworkEntry[] {
  return [...entries].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    return Number(a.id ?? 0) - Number(b.id ?? 0);
  });
}

function rateWithinBounds(
  compoundId: PedCompoundId,
  hormoneKey: PedHormoneKey,
  rate: number
): boolean {
  const generic = GENERIC_LINEAR_RATES[compoundId]?.[hormoneKey];
  if (generic == null) return false;
  const max = Math.max(Math.abs(generic) * 4, 0.01);
  return Math.abs(rate) <= max;
}

interface PersonalSensitivity {
  compoundId: PedCompoundId;
  hormoneKey: PedHormoneKey;
  perUnitDelta: number;
  samples: number;
}

function inferPersonalSensitivities(entries: PedBloodworkEntry[]): PersonalSensitivity[] {
  const sorted = sortEntriesChronologically(entries);
  const buckets = new Map<string, number[]>();

  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      const earlier = sorted[i];
      const later = sorted[j];
      for (const def of PED_COMPOUND_DEFINITIONS) {
        if (!pairHasIsolatedCompoundChange(earlier, later, def.id)) continue;
        const doseDelta = getCompoundDose(later, def.id) - getCompoundDose(earlier, def.id);
        if (Math.abs(doseDelta) < 0.01) continue;

        for (const hormoneKey of LINEAR_HORMONE_KEYS) {
          const valueEarlier = earlier.hormones[hormoneKey];
          const valueLater = later.hormones[hormoneKey];
          if (valueEarlier == null || valueLater == null) continue;
          const rate = (valueLater - valueEarlier) / doseDelta;
          if (!Number.isFinite(rate) || !rateWithinBounds(def.id, hormoneKey, rate)) continue;
          const key = `${def.id}:${hormoneKey}`;
          const list = buckets.get(key) ?? [];
          list.push(rate);
          buckets.set(key, list);
        }
      }
    }
  }

  const out: PersonalSensitivity[] = [];
  for (const [key, rates] of buckets.entries()) {
    const [compoundId, hormoneKey] = key.split(":") as [PedCompoundId, PedHormoneKey];
    const perUnitDelta = median(rates);
    if (perUnitDelta == null) continue;
    out.push({
      compoundId,
      hormoneKey,
      perUnitDelta: roundHormoneValue(perUnitDelta),
      samples: rates.length,
    });
  }
  return out;
}

function confidenceFromSamples(samples: number): HormoneEstimate["confidence"] {
  if (samples >= 3) return "high";
  if (samples >= 2) return "medium";
  return "low";
}

function blendRate(
  personal: PersonalSensitivity | undefined,
  generic: number | undefined
): { rate: number | null; confidence: HormoneEstimate["confidence"]; source: "personal" | "typical" } {
  if (personal && personal.samples >= 2 && generic != null) {
    const weight = personal.samples >= 3 ? 0.75 : 0.55;
    return {
      rate: roundHormoneValue(personal.perUnitDelta * weight + generic * (1 - weight)),
      confidence: confidenceFromSamples(personal.samples),
      source: "personal",
    };
  }
  if (personal && personal.samples >= 1) {
    return {
      rate: personal.perUnitDelta,
      confidence: confidenceFromSamples(personal.samples),
      source: "personal",
    };
  }
  if (generic != null) {
    return { rate: generic, confidence: "low", source: "typical" };
  }
  return { rate: null, confidence: "low", source: "typical" };
}

function applyLinearCompoundShift(
  hormones: PedBloodworkHormones,
  compoundId: PedCompoundId,
  doseDelta: number,
  sensitivities: PersonalSensitivity[]
): PedBloodworkHormones {
  const next = { ...hormones };
  for (const hormoneKey of LINEAR_HORMONE_KEYS) {
    const personal = sensitivities.find(
      (row) => row.compoundId === compoundId && row.hormoneKey === hormoneKey
    );
    const generic = GENERIC_LINEAR_RATES[compoundId]?.[hormoneKey];
    const { rate } = blendRate(personal, generic);
    if (rate == null) continue;
    const current = next[hormoneKey];
    if (current == null) continue;
    next[hormoneKey] = roundHormoneValue(current + doseDelta * rate);
  }
  return next;
}

function estimateFromCompounds(
  baseline: PedBloodworkHormones,
  compounds: PedCompoundDose[]
): { estimates: PedPlanEstimate["estimates"]; warnings: string[] } {
  const warnings: string[] = [];
  let totalT = baseline.totalTestosterone ?? 450;
  let freeT = baseline.freeTestosterone ?? 12;
  let e2 = baseline.estradiol ?? 25;
  let prolactin = baseline.prolactin ?? 10;
  let shbg = baseline.shbg ?? 35;
  let lh = baseline.lh ?? 5;
  let fsh = baseline.fsh ?? 5;
  let igf1 = baseline.igf1 ?? 180;

  let hasBaseline = baseline.totalTestosterone != null;
  if (!hasBaseline) {
    warnings.push(
      "No baseline testosterone on file — estimates assume a mid-range starting point (~450 ng/dL)."
    );
  }

  for (const item of compounds) {
    const def = PED_COMPOUND_BY_ID.get(item.compoundId);
    if (!def || !Number.isFinite(item.dose) || item.dose <= 0) continue;

    switch (item.compoundId) {
      case "testosterone": {
        const addedT = item.dose * 7.5;
        totalT += addedT;
        freeT += addedT * 0.015;
        e2 += item.dose * 0.35;
        prolactin += item.dose * 0.015;
        lh = Math.max(0.1, lh * 0.15);
        fsh = Math.max(0.1, fsh * 0.15);
        if (item.dose > def.recommended.max) {
          warnings.push(
            `Testosterone at ${item.dose} mg/week exceeds typical upper range — estrogen and prolactin may rise faster.`
          );
        }
        break;
      }
      case "anavar": {
        totalT -= item.dose * 4;
        freeT -= item.dose * 0.05;
        shbg += item.dose * 0.15;
        lh = Math.max(0.1, lh * 0.4);
        fsh = Math.max(0.1, fsh * 0.4);
        if (item.dose > def.recommended.max) {
          warnings.push(`Anavar above ${def.recommended.max} mg/day may increase suppression and liver stress.`);
        }
        break;
      }
      case "masteron": {
        e2 -= item.dose * 0.08;
        shbg += item.dose * 0.05;
        break;
      }
      case "primo": {
        e2 += item.dose * 0.02;
        shbg += item.dose * 0.08;
        break;
      }
      case "hgh": {
        igf1 += item.dose * 35;
        break;
      }
    }
  }

  totalT = Math.max(50, totalT);
  freeT = Math.max(1, freeT);
  e2 = Math.max(5, e2);
  prolactin = Math.max(2, prolactin);
  shbg = Math.max(10, shbg);
  lh = Math.max(0.1, lh);
  fsh = Math.max(0.1, fsh);
  igf1 = Math.max(80, igf1);

  const mk = (
    key: keyof PedBloodworkHormones,
    value: number,
    unit: string,
    note: string,
    confidence: HormoneEstimate["confidence"] = "medium"
  ): HormoneEstimate => {
    const base = baseline[key];
    const delta = base != null ? round1(value - base) : null;
    return { value: round1(value), delta, unit, confidence, note };
  };

  return {
    warnings,
    estimates: {
      totalTestosterone: mk(
        "totalTestosterone",
        totalT,
        "ng/dL",
        "Exogenous testosterone raises total T roughly in proportion to weekly dose."
      ),
      freeTestosterone: mk(
        "freeTestosterone",
        freeT,
        "pg/mL",
        "Free T tends to move with total T but is also affected by SHBG."
      ),
      estradiol: mk(
        "estradiol",
        e2,
        "pg/mL",
        "Aromatizable androgens raise E2; Masteron may lower it slightly.",
        compounds.some((c) => c.compoundId === "testosterone") ? "medium" : "low"
      ),
      prolactin: mk(
        "prolactin",
        prolactin,
        "ng/mL",
        "High androgen load without estrogen control can nudge prolactin up.",
        "low"
      ),
      shbg: mk(
        "shbg",
        shbg,
        "nmol/L",
        "Orals and some DHT derivatives can raise SHBG.",
        "low"
      ),
      lh: mk(
        "lh",
        lh,
        "mIU/mL",
        "Exogenous androgens suppress LH/FSH via HPG axis feedback.",
        "medium"
      ),
      fsh: mk(
        "fsh",
        fsh,
        "mIU/mL",
        "Exogenous androgens suppress LH/FSH via HPG axis feedback.",
        "medium"
      ),
      igf1: mk(
        "igf1",
        igf1,
        "ng/mL",
        "HGH primarily affects IGF-1 rather than sex hormones.",
        compounds.some((c) => c.compoundId === "hgh") ? "medium" : "high"
      ),
    },
  };
}

function getScenarioCompoundDose(
  scenario: PedPlanScenario,
  compoundId: PedCompoundId
): number {
  return scenario.plannedCompounds.find((item) => item.compoundId === compoundId)?.dose ?? 0;
}

function compoundsMatchStable(
  entryA: PedBloodworkEntry,
  entryB: PedBloodworkEntry
): boolean {
  for (const def of PED_COMPOUND_DEFINITIONS) {
    if (
      !dosesStable(
        getCompoundDose(entryA, def.id),
        getCompoundDose(entryB, def.id),
        doseTolerance(def.id)
      )
    ) {
      return false;
    }
  }
  return true;
}

function planSimilarity(entry: PedBloodworkEntry, scenario: PedPlanScenario): number {
  let score = 0;
  let weightSum = 0;

  for (const def of PED_COMPOUND_DEFINITIONS) {
    const plannedDose = getScenarioCompoundDose(scenario, def.id);
    const entryDose = getCompoundDose(entry, def.id);
    const tolerance = Math.max(doseTolerance(def.id), 1);
    const active = plannedDose > 0 || entryDose > 0;
    const weight = active ? 1.2 : 0.35;
    const diff = Math.abs(plannedDose - entryDose);
    score += weight * (1 / (1 + diff / tolerance));
    weightSum += weight;
  }

  if (scenario.pinsPerWeek != null) {
    if (entry.pinsPerWeek != null) {
      const diff = Math.abs(scenario.pinsPerWeek - entry.pinsPerWeek);
      score += 0.6 * (1 / (1 + diff));
      weightSum += 0.6;
    } else {
      weightSum += 0.15;
      score += 0.08;
    }
  }

  if (scenario.bodyFatPercent != null) {
    if (entry.bodyFatPercent != null) {
      const diff = Math.abs(scenario.bodyFatPercent - entry.bodyFatPercent);
      score += 0.5 * (1 / (1 + diff / 2));
      weightSum += 0.5;
    } else {
      weightSum += 0.15;
      score += 0.08;
    }
  }

  return weightSum > 0 ? score / weightSum : 0;
}

interface ContextSensitivity {
  hormoneKey: PedHormoneKey;
  perPinDelta: number | null;
  pinSamples: number;
  perBodyFatDelta: number | null;
  bodyFatSamples: number;
}

function inferContextSensitivities(entries: PedBloodworkEntry[]): ContextSensitivity[] {
  const sorted = sortEntriesChronologically(entries);
  const pinBuckets = new Map<PedHormoneKey, number[]>();
  const bfBuckets = new Map<PedHormoneKey, number[]>();

  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      const earlier = sorted[i];
      const later = sorted[j];
      if (!compoundsMatchStable(earlier, later)) continue;

      const pinDelta =
        earlier.pinsPerWeek != null && later.pinsPerWeek != null
          ? later.pinsPerWeek - earlier.pinsPerWeek
          : null;
      const bfDelta =
        earlier.bodyFatPercent != null && later.bodyFatPercent != null
          ? later.bodyFatPercent - earlier.bodyFatPercent
          : null;

      for (const hormoneKey of LINEAR_HORMONE_KEYS) {
        const valueEarlier = earlier.hormones[hormoneKey];
        const valueLater = later.hormones[hormoneKey];
        if (valueEarlier == null || valueLater == null) continue;
        const hormoneDelta = valueLater - valueEarlier;

        if (pinDelta != null && Math.abs(pinDelta) >= 1) {
          const rate = hormoneDelta / pinDelta;
          if (Number.isFinite(rate) && Math.abs(rate) <= 200) {
            const list = pinBuckets.get(hormoneKey) ?? [];
            list.push(rate);
            pinBuckets.set(hormoneKey, list);
          }
        }

        if (bfDelta != null && Math.abs(bfDelta) >= 0.5) {
          const rate = hormoneDelta / bfDelta;
          if (Number.isFinite(rate) && Math.abs(rate) <= 50) {
            const list = bfBuckets.get(hormoneKey) ?? [];
            list.push(rate);
            bfBuckets.set(hormoneKey, list);
          }
        }
      }
    }
  }

  return LINEAR_HORMONE_KEYS.map((hormoneKey) => ({
    hormoneKey,
    perPinDelta: median(pinBuckets.get(hormoneKey) ?? []),
    pinSamples: pinBuckets.get(hormoneKey)?.length ?? 0,
    perBodyFatDelta: median(bfBuckets.get(hormoneKey) ?? []),
    bodyFatSamples: bfBuckets.get(hormoneKey)?.length ?? 0,
  }));
}

function adjustValueForScenario(
  entry: PedBloodworkEntry,
  hormoneKey: PedHormoneKey,
  value: number,
  scenario: PedPlanScenario,
  compoundSensitivities: PersonalSensitivity[],
  contextSensitivities: ContextSensitivity[]
): number {
  let adjusted = value;

  for (const def of PED_COMPOUND_DEFINITIONS) {
    const doseDelta = getScenarioCompoundDose(scenario, def.id) - getCompoundDose(entry, def.id);
    if (Math.abs(doseDelta) < 0.5) continue;
    const personal = compoundSensitivities.find(
      (row) => row.compoundId === def.id && row.hormoneKey === hormoneKey
    );
    const generic = GENERIC_LINEAR_RATES[def.id]?.[hormoneKey];
    const { rate } = blendRate(personal, generic);
    if (rate != null) adjusted += doseDelta * rate;
  }

  const context = contextSensitivities.find((row) => row.hormoneKey === hormoneKey);
  if (context && entry.pinsPerWeek != null && scenario.pinsPerWeek != null) {
    const pinDelta = scenario.pinsPerWeek - entry.pinsPerWeek;
    if (Math.abs(pinDelta) >= 1 && context.perPinDelta != null) {
      adjusted += pinDelta * context.perPinDelta;
    }
  }
  if (context && entry.bodyFatPercent != null && scenario.bodyFatPercent != null) {
    const bfDelta = scenario.bodyFatPercent - entry.bodyFatPercent;
    if (Math.abs(bfDelta) >= 0.5 && context.perBodyFatDelta != null) {
      adjusted += bfDelta * context.perBodyFatDelta;
    }
  }

  return roundHormoneValue(adjusted);
}

function medianHormoneValues(entries: PedBloodworkEntry[]): PedBloodworkHormones {
  const out = { ...EMPTY_HORMONES };
  for (const hormoneKey of Object.keys(HORMONE_LABELS) as PedHormoneKey[]) {
    const values = entries
      .map((entry) => entry.hormones[hormoneKey])
      .filter((value): value is number => value != null);
    out[hormoneKey] = median(values);
  }
  return out;
}

function predictLinearHormone(
  hormoneKey: PedHormoneKey,
  compoundEntries: PedBloodworkEntry[],
  scenario: PedPlanScenario,
  compoundSensitivities: PersonalSensitivity[],
  contextSensitivities: ContextSensitivity[]
): {
  value: number | null;
  confidence: HormoneEstimate["confidence"];
  note: string;
  matches: number;
} {
  const matches = compoundEntries
    .filter((entry) => entry.hormones[hormoneKey] != null)
    .map((entry) => ({
      entry,
      sim: planSimilarity(entry, scenario),
      value: entry.hormones[hormoneKey] as number,
    }))
    .filter((row) => row.sim > 0.08)
    .sort((a, b) => b.sim - a.sim);

  if (matches.length > 0) {
    const top = matches.slice(0, Math.min(8, matches.length));
    let totalWeight = 0;
    let weighted = 0;
    for (const row of top) {
      const adjusted = adjustValueForScenario(
        row.entry,
        hormoneKey,
        row.value,
        scenario,
        compoundSensitivities,
        contextSensitivities
      );
      const weight = row.sim * row.sim;
      weighted += weight * adjusted;
      totalWeight += weight;
    }
    const confidence =
      top.length >= 4 && top[0].sim >= 0.45
        ? "high"
        : top.length >= 2 && top[0].sim >= 0.3
          ? "medium"
          : "low";
    return {
      value: round1(weighted / totalWeight),
      confidence,
      note: `Estimated from ${top.length} similar logged bloodwork pattern${top.length === 1 ? "" : "s"} (compounds, doses, pins, body fat).`,
      matches: top.length,
    };
  }

  const anchor = medianHormoneValues(compoundEntries)[hormoneKey];
  if (anchor == null) {
    return {
      value: null,
      confidence: "low",
      note: "Not enough on-cycle bloodwork logged for this marker.",
      matches: 0,
    };
  }

  let extrapolated = anchor;
  for (const def of PED_COMPOUND_DEFINITIONS) {
    const plannedDose = getScenarioCompoundDose(scenario, def.id);
    if (plannedDose <= 0) continue;
    const personal = compoundSensitivities.find(
      (row) => row.compoundId === def.id && row.hormoneKey === hormoneKey
    );
    const generic = GENERIC_LINEAR_RATES[def.id]?.[hormoneKey];
    const { rate } = blendRate(personal, generic);
    if (rate != null) extrapolated += plannedDose * rate;
  }

  return {
    value: round1(extrapolated),
    confidence: "low",
    note: "Limited matching history — extrapolated from your on-cycle medians and typical response rates.",
    matches: 0,
  };
}

function predictSuppressionHormone(
  hormoneKey: "lh" | "fsh",
  compoundEntries: PedBloodworkEntry[],
  scenario: PedPlanScenario
): HormoneEstimate {
  const matches = compoundEntries
    .filter((entry) => entry.hormones[hormoneKey] != null)
    .map((entry) => ({
      sim: planSimilarity(entry, scenario),
      value: entry.hormones[hormoneKey] as number,
    }))
    .filter((row) => row.sim > 0.08)
    .sort((a, b) => b.sim - a.sim);

  if (matches.length > 0) {
    const top = matches.slice(0, Math.min(6, matches.length));
    let totalWeight = 0;
    let weighted = 0;
    for (const row of top) {
      const weight = row.sim * row.sim;
      weighted += weight * row.value;
      totalWeight += weight;
    }
    return {
      value: round1(weighted / totalWeight),
      delta: null,
      unit: canonicalUnitLabel(hormoneKey),
      confidence: top.length >= 3 ? "medium" : "low",
      note: "Estimated from similar on-cycle bloodwork patterns.",
    };
  }

  let value = medianHormoneValues(compoundEntries)[hormoneKey] ?? (hormoneKey === "lh" ? 5 : 5);
  for (const item of scenario.plannedCompounds) {
    if (item.compoundId === "testosterone") {
      value = Math.max(0.1, value * 0.15);
    } else if (item.compoundId === "anavar") {
      value = Math.max(0.1, value * 0.4);
    }
  }
  return {
    value: round1(value),
    delta: null,
    unit: canonicalUnitLabel(hormoneKey),
    confidence: "low",
    note: "Estimated suppression from planned androgens and your logged on-cycle range.",
  };
}

export function buildPersonalizedPedPlan(
  allEntries: PedBloodworkEntry[],
  scenario: PedPlanScenario
): PedPlanEstimate {
  const sorted = sortEntriesChronologically(allEntries);
  const compoundEntries = sorted.filter((entry) => entry.compounds.length > 0);

  if (!scenario.plannedCompounds.length) {
    return {
      entriesAnalyzed: sorted.length,
      compoundEntriesUsed: compoundEntries.length,
      patternMatchesUsed: 0,
      scenario,
      estimates: {} as PedPlanEstimate["estimates"],
      responseInsights: [],
      recommendations: [],
      warnings: ["Add at least one planned compound to estimate bloodwork."],
      disclaimer:
        "These projections are educational estimates from your logged patterns. Individual response varies widely. Always use physician-supervised labs.",
    };
  }

  const compoundSensitivities = inferPersonalSensitivities(compoundEntries);
  const contextSensitivities = inferContextSensitivities(compoundEntries);
  const warnings: string[] = [];

  if (compoundEntries.length === 0) {
    warnings.push(
      "Log bloodwork while on cycle (with compounds, doses, and context) to unlock pattern-based estimates."
    );
  } else if (compoundEntries.length < 2) {
    warnings.push(
      "Only one on-cycle blood draw logged — estimates will improve as you add more entries."
    );
  } else {
    warnings.push(
      `Using ${compoundEntries.length} on-cycle bloodwork entries to match compounds, doses, pin frequency, and body fat.`
    );
  }

  let maxMatches = 0;
  const estimates = {} as PedPlanEstimate["estimates"];
  for (const hormoneKey of Object.keys(HORMONE_LABELS) as PedHormoneKey[]) {
    if (hormoneKey === "lh" || hormoneKey === "fsh") {
      estimates[hormoneKey] = predictSuppressionHormone(
        hormoneKey,
        compoundEntries,
        scenario
      );
      continue;
    }

    const prediction = predictLinearHormone(
      hormoneKey,
      compoundEntries,
      scenario,
      compoundSensitivities,
      contextSensitivities
    );
    maxMatches = Math.max(maxMatches, prediction.matches);
    estimates[hormoneKey] = {
      value: prediction.value,
      delta: null,
      unit: canonicalUnitLabel(hormoneKey),
      confidence: prediction.confidence,
      note: prediction.note,
    };
  }

  const responseInsights: PedCompoundResponseInsight[] = [];
  for (const planned of scenario.plannedCompounds) {
    const def = PED_COMPOUND_BY_ID.get(planned.compoundId);
    if (!def) continue;
    for (const hormoneKey of LINEAR_HORMONE_KEYS) {
      const personal = compoundSensitivities.find(
        (row) => row.compoundId === planned.compoundId && row.hormoneKey === hormoneKey
      );
      const genericRate = GENERIC_LINEAR_RATES[planned.compoundId]?.[hormoneKey];
      if (!personal && genericRate == null) continue;
      const blended = blendRate(personal, genericRate);
      responseInsights.push({
        compoundId: planned.compoundId,
        compoundName: def.name,
        hormoneKey,
        hormoneLabel: HORMONE_LABELS[hormoneKey],
        unit: canonicalUnitLabel(hormoneKey),
        doseUnit:
          def.doseUnit === "mg_day"
            ? "mg/day"
            : def.doseUnit === "iu_day"
              ? "IU/day"
              : "mg/week",
        perUnitEffect: blended.rate,
        samples: personal?.samples ?? 0,
        confidence: blended.confidence,
        source: blended.source,
      });
    }
  }

  const recommendations = scenario.plannedCompounds
    .map((item) => {
      const def = PED_COMPOUND_BY_ID.get(item.compoundId);
      if (!def) return null;
      const withinRange =
        item.dose >= def.recommended.min && item.dose <= def.recommended.max;
      return {
        compoundId: item.compoundId,
        name: def.name,
        recommended: def.recommended,
        withinRange,
        plannedDose: item.dose,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  for (const rec of recommendations) {
    if (!rec.withinRange) {
      warnings.push(
        `${rec.name}: planned ${rec.plannedDose} is outside the typical ${rec.recommended.min}–${rec.recommended.max} range.`
      );
    }
  }

  return {
    entriesAnalyzed: sorted.length,
    compoundEntriesUsed: compoundEntries.length,
    patternMatchesUsed: maxMatches,
    scenario,
    estimates,
    responseInsights,
    recommendations,
    warnings,
    disclaimer:
      "These projections estimate absolute lab values from your logged on-cycle patterns (compounds, doses, pin frequency, body fat). They are not medical advice.",
  };
}

/** @deprecated Use buildPersonalizedPedPlan with a full scenario */
export function buildPedPlanEstimate(
  baseline: PedBloodworkEntry | null,
  plannedCompounds: PedCompoundDose[]
): PedPlanEstimate {
  return buildPersonalizedPedPlan(baseline ? [baseline] : [], {
    plannedCompounds,
    pinsPerWeek: baseline?.pinsPerWeek ?? null,
    bodyFatPercent: baseline?.bodyFatPercent ?? null,
  });
}

export function compareBloodworkEntries(
  entryA: PedBloodworkEntry,
  entryB: PedBloodworkEntry
): PedCompareResult {
  const hormoneDiffs = buildHormoneCompareRows(
    entryA.hormones,
    entryB.hormones,
    entryA.compounds,
    entryB.compounds
  );

  const bodyFatDelta =
    entryA.bodyFatPercent != null && entryB.bodyFatPercent != null
      ? round1(entryB.bodyFatPercent - entryA.bodyFatPercent)
      : null;

  return {
    entryA: {
      id: entryA.id ?? entryA.date,
      title: entryTitle(entryA),
      date: entryA.date,
      bodyFatPercent: entryA.bodyFatPercent,
      compoundsLabel: formatCompoundStack(entryA.compounds),
    },
    entryB: {
      id: entryB.id ?? entryB.date,
      title: entryTitle(entryB),
      date: entryB.date,
      bodyFatPercent: entryB.bodyFatPercent,
      compoundsLabel: formatCompoundStack(entryB.compounds),
    },
    hormoneDiffs,
    bodyFatDelta,
    alerts: softAlertsForCompare(entryA, entryB, hormoneDiffs),
  };
}

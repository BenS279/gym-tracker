import type { PedBloodworkHormones, PedCompoundDose, PedCompoundId } from "./ped-compounds.js";
import { canonicalUnitLabel, type PedHormoneKey } from "./ped-hormone-units.js";

export type PedRangeStatus = "low" | "normal" | "high" | "unknown";

export type PedSoftAlertLevel = "info" | "caution";

export interface PedHormoneReference {
  key: PedHormoneKey;
  label: string;
  unit: string;
  low: number;
  high: number;
  note: string;
}

export interface PedSoftAlert {
  level: PedSoftAlertLevel;
  message: string;
  hormoneKey?: PedHormoneKey;
}

export interface PedHormoneCompareRow {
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

const HORMONE_REFERENCES: Record<PedHormoneKey, Omit<PedHormoneReference, "key" | "label" | "unit">> = {
  totalTestosterone: {
    low: 300,
    high: 1000,
    note: "Adult male typical lab range",
  },
  freeTestosterone: {
    low: 5,
    high: 25,
    note: "Adult male typical; varies by assay",
  },
  estradiol: {
    low: 10,
    high: 40,
    note: "Sensitive E2 assay; may run higher on cycle",
  },
  prolactin: {
    low: 2,
    high: 15,
    note: "Adult male typical",
  },
  shbg: {
    low: 10,
    high: 70,
    note: "Adult male typical",
  },
  lh: {
    low: 1.5,
    high: 9,
    note: "Often suppressed on exogenous androgens",
  },
  fsh: {
    low: 1.5,
    high: 12,
    note: "Often suppressed on exogenous androgens",
  },
  igf1: {
    low: 80,
    high: 250,
    note: "Age-dependent; broad adult range",
  },
};

const MARKEDLY_HIGH: Partial<Record<PedHormoneKey, number>> = {
  totalTestosterone: 1500,
  estradiol: 60,
  prolactin: 25,
  igf1: 350,
};

const SUPPRESSIVE_COMPOUNDS: PedCompoundId[] = [
  "testosterone",
  "anavar",
  "masteron",
  "primo",
];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function getHormoneReference(key: PedHormoneKey): PedHormoneReference {
  const ref = HORMONE_REFERENCES[key];
  return {
    key,
    label: HORMONE_LABELS[key],
    unit: canonicalUnitLabel(key),
    ...ref,
  };
}

export function formatReferenceRange(key: PedHormoneKey): string {
  const ref = getHormoneReference(key);
  return `${ref.low}–${ref.high} ${ref.unit}`;
}

export function computePercentDelta(valueA: number | null, valueB: number | null): number | null {
  if (valueA == null || valueB == null) return null;
  if (valueA === 0) return valueB === 0 ? 0 : null;
  return round1(((valueB - valueA) / Math.abs(valueA)) * 100);
}

export function formatPercentDelta(percent: number | null): string {
  if (percent == null) return "—";
  const prefix = percent > 0 ? "+" : "";
  return `${prefix}${percent}%`;
}

function hasSuppressiveCompounds(compounds: PedCompoundDose[]): boolean {
  return compounds.some(
    (item) => SUPPRESSIVE_COMPOUNDS.includes(item.compoundId) && item.dose > 0
  );
}

function getCompoundDose(compounds: PedCompoundDose[], compoundId: PedCompoundId): number {
  return compounds.find((item) => item.compoundId === compoundId)?.dose ?? 0;
}

export function classifyHormoneValue(
  key: PedHormoneKey,
  value: number | null,
  compounds: PedCompoundDose[] = []
): PedRangeStatus {
  if (value == null) return "unknown";
  const ref = HORMONE_REFERENCES[key];
  if (value < ref.low) {
    if ((key === "lh" || key === "fsh") && hasSuppressiveCompounds(compounds)) {
      return "normal";
    }
    return "low";
  }
  if (value > ref.high) return "high";
  return "normal";
}

function dedupeAlerts(alerts: PedSoftAlert[]): PedSoftAlert[] {
  const seen = new Set<string>();
  return alerts.filter((alert) => {
    if (seen.has(alert.message)) return false;
    seen.add(alert.message);
    return true;
  });
}

export function softAlertsForEntry(entry: {
  hormones: PedBloodworkHormones;
  compounds: PedCompoundDose[];
}): PedSoftAlert[] {
  const alerts: PedSoftAlert[] = [];
  const onCycle = hasSuppressiveCompounds(entry.compounds);

  for (const key of Object.keys(HORMONE_LABELS) as PedHormoneKey[]) {
    const value = entry.hormones[key];
    if (value == null) continue;
    const ref = getHormoneReference(key);
    const status = classifyHormoneValue(key, value, entry.compounds);

    if (status === "low") {
      if ((key === "lh" || key === "fsh") && onCycle) {
        alerts.push({
          level: "info",
          hormoneKey: key,
          message: `${ref.label} is suppressed — commonly expected while on androgens.`,
        });
      } else {
        alerts.push({
          level: "caution",
          hormoneKey: key,
          message: `${ref.label} (${value} ${ref.unit}) is below typical reference (${formatReferenceRange(key)}).`,
        });
      }
    } else if (status === "high") {
      alerts.push({
        level: "caution",
        hormoneKey: key,
        message: `${ref.label} (${value} ${ref.unit}) is above typical reference (${formatReferenceRange(key)}).`,
      });
    }

    const marked = MARKEDLY_HIGH[key];
    if (marked != null && value > marked) {
      alerts.push({
        level: "caution",
        hormoneKey: key,
        message: `${ref.label} is markedly elevated (${value} ${ref.unit}). Worth reviewing with a physician.`,
      });
    }
  }

  return dedupeAlerts(alerts);
}

export function buildHormoneCompareRows(
  hormonesA: PedBloodworkHormones,
  hormonesB: PedBloodworkHormones,
  compoundsA: PedCompoundDose[],
  compoundsB: PedCompoundDose[]
): PedHormoneCompareRow[] {
  return (Object.keys(HORMONE_LABELS) as PedHormoneKey[]).map((key) => {
    const valueA = hormonesA[key];
    const valueB = hormonesB[key];
    const delta =
      valueA != null && valueB != null ? round1(valueB - valueA) : null;
    return {
      key,
      label: HORMONE_LABELS[key],
      unit: canonicalUnitLabel(key),
      valueA,
      valueB,
      delta,
      percentDelta: computePercentDelta(valueA, valueB),
      referenceLabel: formatReferenceRange(key),
      rangeA: classifyHormoneValue(key, valueA, compoundsA),
      rangeB: classifyHormoneValue(key, valueB, compoundsB),
    };
  });
}

export function softAlertsForCompare(
  entryA: { hormones: PedBloodworkHormones; compounds: PedCompoundDose[] },
  entryB: { hormones: PedBloodworkHormones; compounds: PedCompoundDose[] },
  rows: PedHormoneCompareRow[]
): PedSoftAlert[] {
  const alerts = [...softAlertsForEntry(entryB), ...softAlertsForEntry(entryA)];

  for (const row of rows) {
    if (row.percentDelta != null && Math.abs(row.percentDelta) >= 50) {
      alerts.push({
        level: "info",
        hormoneKey: row.key,
        message: `${row.label} changed by ${formatPercentDelta(row.percentDelta)} between the two entries.`,
      });
    }

    if (
      row.rangeA === "normal" &&
      (row.rangeB === "high" || row.rangeB === "low") &&
      row.valueB != null
    ) {
      alerts.push({
        level: "caution",
        hormoneKey: row.key,
        message: `${row.label} moved outside the typical reference range (${row.referenceLabel}).`,
      });
    }

    if (row.rangeA === "low" && row.rangeB === "high") {
      alerts.push({
        level: "caution",
        hormoneKey: row.key,
        message: `${row.label} rose from below to above typical reference — a large swing worth noting.`,
      });
    }
  }

  const e2Row = rows.find((row) => row.key === "estradiol");
  if (e2Row?.delta != null && e2Row.delta > 15) {
    const testA = getCompoundDose(entryA.compounds, "testosterone");
    const testB = getCompoundDose(entryB.compounds, "testosterone");
    if (testB <= testA + 25) {
      alerts.push({
        level: "caution",
        hormoneKey: "estradiol",
        message:
          "Estradiol rose significantly without a matching testosterone dose increase — aromatization may have shifted.",
      });
    }
  }

  const prolactinRow = rows.find((row) => row.key === "prolactin");
  if (
    prolactinRow?.delta != null &&
    prolactinRow.delta > 5 &&
    prolactinRow.rangeB !== "normal"
  ) {
    alerts.push({
      level: "caution",
      hormoneKey: "prolactin",
      message: "Prolactin trended up between these entries — monitor if symptoms present.",
    });
  }

  return dedupeAlerts(alerts);
}

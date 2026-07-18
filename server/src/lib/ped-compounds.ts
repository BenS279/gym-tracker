/** Educational compound profiles for trend estimation — not medical advice. */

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

export interface PedPlanEstimate {
  baselineDate: string | null;
  baseline: PedBloodworkHormones;
  plannedCompounds: PedCompoundDose[];
  estimates: Record<keyof PedBloodworkHormones, HormoneEstimate>;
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

export function buildPedPlanEstimate(
  baseline: PedBloodworkEntry | null,
  plannedCompounds: PedCompoundDose[]
): PedPlanEstimate {
  const hormones = baseline?.hormones ?? EMPTY_HORMONES;
  const { estimates, warnings } = estimateFromCompounds(hormones, plannedCompounds);

  const recommendations = plannedCompounds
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
    baselineDate: baseline?.date ?? null,
    baseline: hormones,
    plannedCompounds,
    estimates,
    recommendations,
    warnings,
    disclaimer:
      "These projections are rough educational estimates based on typical pharmacology patterns. Individual response varies widely. Always use physician-supervised labs and do not treat this as dosing or medical advice.",
  };
}

export function compareBloodworkEntries(
  entryA: PedBloodworkEntry,
  entryB: PedBloodworkEntry
): {
  dateA: string;
  dateB: string;
  hormoneDiffs: Array<{
    key: keyof PedBloodworkHormones;
    label: string;
    unit: string;
    valueA: number | null;
    valueB: number | null;
    delta: number | null;
  }>;
  compoundChanges: string[];
  bodyFatDelta: number | null;
} {
  const labels: Record<keyof PedBloodworkHormones, { label: string; unit: string }> = {
    totalTestosterone: { label: "Total testosterone", unit: "ng/dL" },
    freeTestosterone: { label: "Free testosterone", unit: "pg/mL" },
    estradiol: { label: "Estradiol (E2)", unit: "pg/mL" },
    prolactin: { label: "Prolactin", unit: "ng/mL" },
    shbg: { label: "SHBG", unit: "nmol/L" },
    lh: { label: "LH", unit: "mIU/mL" },
    fsh: { label: "FSH", unit: "mIU/mL" },
    igf1: { label: "IGF-1", unit: "ng/mL" },
  };

  const hormoneDiffs = (Object.keys(labels) as Array<keyof PedBloodworkHormones>).map((key) => {
    const valueA = entryA.hormones[key];
    const valueB = entryB.hormones[key];
    const delta =
      valueA != null && valueB != null ? round1(valueB - valueA) : null;
    return {
      key,
      label: labels[key].label,
      unit: labels[key].unit,
      valueA,
      valueB,
      delta,
    };
  });

  const formatStack = (compounds: PedCompoundDose[]) =>
    compounds
      .map((c) => {
        const def = PED_COMPOUND_BY_ID.get(c.compoundId);
        const unit =
          def?.doseUnit === "mg_day"
            ? "mg/day"
            : def?.doseUnit === "iu_day"
              ? "IU/day"
              : "mg/week";
        return `${def?.name ?? c.compoundId} ${c.dose} ${unit}`;
      })
      .join(", ") || "None logged";

  const compoundChanges = [
    `Earlier (${entryA.entryName ?? entryA.date}): ${formatStack(entryA.compounds)}`,
    `Later (${entryB.entryName ?? entryB.date}): ${formatStack(entryB.compounds)}`,
  ];

  const bodyFatDelta =
    entryA.bodyFatPercent != null && entryB.bodyFatPercent != null
      ? round1(entryB.bodyFatPercent - entryA.bodyFatPercent)
      : null;

  return {
    dateA: entryA.date,
    dateB: entryB.date,
    hormoneDiffs,
    compoundChanges,
    bodyFatDelta,
  };
}

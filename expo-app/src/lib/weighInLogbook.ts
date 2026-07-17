import { kgToBodyweightDisplay, type BodyweightUnit } from "./units";

export interface WeighInLogbookRow {
  date: string;
  dayOfMonth: number;
  weekdayShort: string;
  recordedDisplay: number;
  movingAverageDisplay: number;
  /** Positive = gaining, negative = losing (display units per week). */
  weeklyRateDisplay: number | null;
  notes: string;
}

export interface WeighInLogbookMonth {
  key: string;
  label: string;
  rows: WeighInLogbookRow[];
}

const MIN_WEIGHT_KG = 25;
const MAX_WEIGHT_KG = 400;
/** Happy Scale-style exponential smoothing half-life (days). */
const SMOOTHING_HALF_LIFE_DAYS = 7;
const WEEKLY_RATE_WINDOW_DAYS = 7;
const MIN_RATE_DISPLAY = 0.05;

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

function daysBetween(later: string, earlier: string): number {
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((parseISODate(later).getTime() - parseISODate(earlier).getTime()) / msPerDay);
}

function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function smoothingFactor(daysSince: number): number {
  if (daysSince <= 0) return 1;
  return 1 - 0.5 ** (daysSince / SMOOTHING_HALF_LIFE_DAYS);
}

function monthLabelFromDate(iso: string): string {
  return parseISODate(iso)
    .toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    .toUpperCase();
}

function toWeeklyRateDisplay(rateKg: number | null, unit: BodyweightUnit): number | null {
  if (rateKg == null) return null;
  const displayAbs = kgToBodyweightDisplay(Math.abs(rateKg), unit);
  if (displayAbs == null || displayAbs < MIN_RATE_DISPLAY) return null;
  return rateKg > 0 ? displayAbs : -displayAbs;
}

/** Interpolate trend on the exponential-smoothed line at a past calendar date. */
function trendKgAtDate(
  history: Array<{ date: string; trendKg: number }>,
  targetDate: string
): number | null {
  if (history.length === 0) return null;
  if (targetDate <= history[0].date) return history[0].trendKg;
  const last = history[history.length - 1];
  if (targetDate >= last.date) return last.trendKg;

  for (let i = 1; i < history.length; i += 1) {
    const prev = history[i - 1];
    const next = history[i];
    if (targetDate > prev.date && targetDate <= next.date) {
      const span = daysBetween(next.date, prev.date);
      if (span <= 0) return next.trendKg;
      const elapsed = daysBetween(targetDate, prev.date);
      const ratio = elapsed / span;
      return prev.trendKg + (next.trendKg - prev.trendKg) * ratio;
    }
  }
  return last.trendKg;
}

export function formatWeighInValue(value: number): string {
  return value.toFixed(1);
}

export function formatWeeklyRateBadge(rateDisplay: number): string {
  return Math.abs(rateDisplay).toFixed(1);
}

export function buildWeighInLogbook(
  entries: Array<{ date?: string; weightKg?: unknown; notes?: unknown }>,
  unit: BodyweightUnit
): WeighInLogbookMonth[] {
  const sorted = entries
    .map((entry) => ({
      date: String(entry.date ?? "").slice(0, 10),
      weightKg: Number(entry.weightKg),
      notes:
        entry.notes != null && String(entry.notes).trim()
          ? String(entry.notes).trim()
          : "",
    }))
    .filter(
      (entry) =>
        entry.date &&
        Number.isFinite(entry.weightKg) &&
        entry.weightKg >= MIN_WEIGHT_KG &&
        entry.weightKg <= MAX_WEIGHT_KG
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const computed: Array<{
    date: string;
    weightKg: number;
    notes: string;
    trendKg: number;
    weeklyRateKg: number | null;
  }> = [];

  for (let i = 0; i < sorted.length; i += 1) {
    const { date, weightKg, notes } = sorted[i];
    let trendKg = weightKg;
    let weeklyRateKg: number | null = null;

    if (i > 0) {
      const prev = computed[i - 1];
      const daysSince = daysBetween(date, prev.date);
      const alpha = smoothingFactor(daysSince);
      trendKg = prev.trendKg + alpha * (weightKg - prev.trendKg);

      const history = computed.map((row) => ({ date: row.date, trendKg: row.trendKg }));
      history.push({ date, trendKg });
      const compareDate = addDays(date, -WEEKLY_RATE_WINDOW_DAYS);
      const earliest = history[0]?.date;
      if (earliest && daysBetween(date, earliest) >= WEEKLY_RATE_WINDOW_DAYS) {
        const pastTrend = trendKgAtDate(history.slice(0, -1), compareDate);
        if (pastTrend != null) {
          weeklyRateKg = trendKg - pastTrend;
        }
      }
    }

    computed.push({ date, weightKg, notes, trendKg, weeklyRateKg });
  }

  const monthMap = new Map<string, WeighInLogbookRow[]>();

  for (const row of [...computed].reverse()) {
    const parsed = parseISODate(row.date);
    const key = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}`;
    const recordedDisplay = kgToBodyweightDisplay(row.weightKg, unit);
    const movingAverageDisplay = kgToBodyweightDisplay(row.trendKg, unit);
    if (recordedDisplay == null || movingAverageDisplay == null) continue;

    const logRow: WeighInLogbookRow = {
      date: row.date,
      dayOfMonth: parsed.getDate(),
      weekdayShort: parsed.toLocaleDateString("en-GB", { weekday: "short" }),
      recordedDisplay,
      movingAverageDisplay,
      weeklyRateDisplay: toWeeklyRateDisplay(row.weeklyRateKg, unit),
      notes: row.notes,
    };

    if (!monthMap.has(key)) monthMap.set(key, []);
    monthMap.get(key)!.push(logRow);
  }

  return [...monthMap.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, rows]) => ({
      key,
      label: rows[0] ? monthLabelFromDate(rows[0].date) : key,
      rows,
    }));
}

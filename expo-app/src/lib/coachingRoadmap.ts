import { addDays, mondayOfWeek, parseISO, toISO } from "./date";
import * as DevDate from "./devDate";
import type { MacroTotals } from "./mealMacros";
import type { BodyweightUnit } from "./units";
import { formatBodyweightFromKg, formatBodyweightPercentChange } from "./units";

export const PHASE_FAT = "fat_loss";
export const PHASE_GAIN = "muscle_gain";

/** Matches web roadmap phase select styling. */
export const PHASE_FAT_COLOR = "#e53935";
export const PHASE_GAIN_COLOR = "#43a047";
export const PHASE_SELECT_TEXT = "#ffffff";

export type RoadmapPhase = typeof PHASE_FAT | typeof PHASE_GAIN;

export function phaseSelectColors(phase: RoadmapPhase): {
  backgroundColor: string;
  color: string;
} {
  return {
    backgroundColor: phase === PHASE_GAIN ? PHASE_GAIN_COLOR : PHASE_FAT_COLOR,
    color: PHASE_SELECT_TEXT,
  };
}

export interface MacroSnapshot {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealSnapshot {
  capturedAt?: string;
  updatedAt?: string;
  training?: MacroSnapshot | null;
  rest?: MacroSnapshot | null;
}

export interface TargetsSnapshot {
  capturedAt: string;
  updatedAt?: string;
  stepsTarget: number;
  cardioCalories: number;
  cardioSessions: number;
}

export interface RoadmapWeekEntry {
  phase?: RoadmapPhase;
  trainingDays?: number;
  notes?: string;
  mealSnapshot?: MealSnapshot | null;
  targetsSnapshot?: TargetsSnapshot | null;
}

export type PlanChangesApplyTo = "current_week" | "next_week";

export interface Roadmap {
  startDate: string;
  weekCount: number;
  weeks: Record<string, RoadmapWeekEntry>;
  /** Which roadmap week receives meal / cardio / workout snapshot updates. */
  planChangesApplyTo?: PlanChangesApplyTo;
}

export interface BuiltWeek {
  weekNumber: number;
  weekStart: string;
  phase: RoadmapPhase;
  trainingDays: number;
  notes: string;
  mealSnapshot: MealSnapshot | null;
  targetsSnapshot: TargetsSnapshot | null;
}

export interface CardioTargets {
  stepsTarget: number;
  cardioCalories: number;
  cardioSessions: number;
}

export interface ComputedWeek {
  avgWeight: number | null;
  changeText: string;
  trendClass: "roadmap-good" | "roadmap-bad" | "roadmap-neutral";
  trainingMacros: MacroSnapshot | null;
  restMacros: MacroSnapshot | null;
  restEmpty: boolean;
  weeklyCals: number | null;
  stepsLabel: string;
  cardioLabel: string;
  trainingDays: number;
  restDays: number;
  mealCaptured: string | null;
}

export type EntriesByDate = Record<string, Record<string, unknown>>;

export async function todayISO(): Promise<string> {
  return DevDate.todayISO();
}

export function formatDateUk(iso: string): string {
  const d = parseISO(iso);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

export function monthNumber(weekNumber: number): number {
  return Math.ceil(weekNumber / 4);
}

function weekDates(weekStartIso: string): string[] {
  const start = parseISO(weekStartIso);
  const out: string[] = [];
  for (let i = 0; i < 7; i++) out.push(toISO(addDays(start, i)));
  return out;
}

export async function weekHasStarted(weekStartIso: string): Promise<boolean> {
  return weekStartIso <= (await todayISO());
}

function weekEntries(entriesByDate: EntriesByDate, weekStartIso: string) {
  return weekDates(weekStartIso)
    .map((d) => entriesByDate[d])
    .filter((e) => e != null);
}

function weekHasCheckIns(entriesByDate: EntriesByDate, weekStartIso: string): boolean {
  return weekEntries(entriesByDate, weekStartIso).length > 0;
}

function formatStepsValue(val: unknown): string {
  if (val == null || !Number.isFinite(Number(val))) return "—";
  const n = Math.round(Number(val));
  if (n >= 1000 && n % 1000 === 0) return `${n / 1000}K`;
  return String(n);
}

function formatCardioTarget(targets: TargetsSnapshot | null | undefined): string {
  if (!targets) return "—";
  const cal = Number(targets.cardioCalories);
  const sessions = Number(targets.cardioSessions);
  if (!Number.isFinite(cal) || !Number.isFinite(sessions)) return "—";
  return `${Math.round(cal)} x ${Math.round(sessions)}`;
}

function isPlausibleWeightKg(val: unknown): boolean {
  const n = Number(val);
  return Number.isFinite(n) && n >= 25 && n <= 400;
}

function roundMacro(n: unknown): number {
  return Math.round(Number(n) || 0);
}

function roundCals(n: unknown): number {
  return Math.round(Number(n) || 0);
}

export function cloneMacros(totals: MacroSnapshot | null | undefined): MacroSnapshot | null {
  if (!totals) return null;
  return {
    calories: roundCals(totals.calories),
    protein: roundMacro(totals.protein),
    carbs: roundMacro(totals.carbs),
    fat: roundMacro(totals.fat),
  };
}

function averageWeightForWeek(entriesByDate: EntriesByDate, weekStartIso: string): number | null {
  if (!weekHasCheckIns(entriesByDate, weekStartIso)) return null;
  const vals = weekEntries(entriesByDate, weekStartIso)
    .filter((e) => isPlausibleWeightKg(e.weightKg))
    .map((e) => Number(e.weightKg));
  if (!vals.length) return null;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function targetsEqual(a: TargetsSnapshot | null, b: TargetsSnapshot | null): boolean {
  if (!a || !b) return false;
  return (
    Number(a.stepsTarget) === Number(b.stepsTarget) &&
    Number(a.cardioCalories) === Number(b.cardioCalories) &&
    Number(a.cardioSessions) === Number(b.cardioSessions)
  );
}

function resolveTargetsForWeek(
  weekStartIso: string,
  saved: RoadmapWeekEntry,
  hasStarted: boolean
): TargetsSnapshot | null {
  if (!hasStarted) return null;
  return saved?.targetsSnapshot || null;
}

function weightTrendClass(
  phase: RoadmapPhase,
  current: number | null,
  previous: number | null
): ComputedWeek["trendClass"] {
  if (current == null || previous == null) return "roadmap-neutral";
  const delta = current - previous;
  if (Math.abs(delta) < 0.05) return "roadmap-neutral";
  if (phase === PHASE_GAIN) return delta > 0 ? "roadmap-good" : "roadmap-bad";
  return delta < 0 ? "roadmap-good" : "roadmap-bad";
}

export function formatWeightKg(
  val: number | null,
  unit: BodyweightUnit = "kg"
): string {
  return formatBodyweightFromKg(val, unit);
}

function formatChangeSinceLastWeek(
  current: number | null,
  previous: number | null,
  unit: BodyweightUnit = "kg"
): string {
  if (current == null || previous == null) return "—";
  const deltaKg = current - previous;
  if (Math.abs(deltaKg) < 0.05) return `0.0 ${unit === "stone" ? "st" : unit}`;
  return formatBodyweightPercentChange(current, previous);
}

function weeklyCalories(
  trainingCals: number | null,
  restCals: number | null,
  trainingDays: number,
  restDays: number
): number | null {
  if (trainingCals == null) return null;
  const rest = restCals != null ? restCals : 0;
  return roundCals(trainingCals) * trainingDays + roundCals(rest) * restDays;
}

export function defaultWeekEntry(): RoadmapWeekEntry {
  return { phase: PHASE_FAT, trainingDays: 5, notes: "" };
}

export function defaultRoadmap(): Roadmap {
  return {
    startDate: toISO(mondayOfWeek(new Date())),
    weekCount: 52,
    weeks: {},
    planChangesApplyTo: "current_week",
  };
}

export function buildWeekList(roadmap: Roadmap): BuiltWeek[] {
  const start = mondayOfWeek(parseISO(roadmap.startDate));
  const count = Math.max(4, Number(roadmap.weekCount) || 52);
  const weeks: BuiltWeek[] = [];

  for (let i = 0; i < count; i++) {
    const weekStart = toISO(addDays(start, i * 7));
    const saved = roadmap.weeks[weekStart] || {};
    const phase =
      saved.phase === PHASE_GAIN ? PHASE_GAIN : saved.phase === PHASE_FAT ? PHASE_FAT : PHASE_FAT;
    const trainingDays =
      saved.trainingDays != null && Number.isFinite(Number(saved.trainingDays))
        ? Math.min(7, Math.max(0, Number(saved.trainingDays)))
        : 5;
    weeks.push({
      weekNumber: i + 1,
      weekStart,
      phase,
      trainingDays,
      notes: saved.notes != null ? String(saved.notes) : "",
      mealSnapshot: saved.mealSnapshot || null,
      targetsSnapshot: saved.targetsSnapshot || null,
    });
  }
  return weeks;
}

export function macrosEqual(a: MacroSnapshot | null, b: MacroSnapshot | null): boolean {
  if (!a || !b) return false;
  return (
    roundCals(a.calories) === roundCals(b.calories) &&
    roundMacro(a.protein) === roundMacro(b.protein) &&
    roundMacro(a.carbs) === roundMacro(b.carbs) &&
    roundMacro(a.fat) === roundMacro(b.fat)
  );
}

export function computeAll(
  weeks: BuiltWeek[],
  roadmap: Roadmap,
  entriesByDate: EntriesByDate,
  startedByWeek: Record<string, boolean>,
  bodyweightUnit: BodyweightUnit = "kg"
): ComputedWeek[] {
  let prevWeight: number | null = null;

  return weeks.map((week) => {
    const saved = roadmap.weeks[week.weekStart] || {};
    const snap = saved.mealSnapshot || week.mealSnapshot;
    const trainingMacros = snap?.training || null;
    const restMacros = snap?.rest || null;
    const restEmpty = !restMacros;

    const trainingDays = week.trainingDays;
    const restDays = 7 - trainingDays;
    const hasStarted = startedByWeek[week.weekStart] ?? false;

    const targets = resolveTargetsForWeek(week.weekStart, saved, hasStarted);
    const avgWeight = averageWeightForWeek(entriesByDate, week.weekStart);
    const changeText = formatChangeSinceLastWeek(avgWeight, prevWeight, bodyweightUnit);
    const trendClass = weightTrendClass(week.phase, avgWeight, prevWeight);
    if (avgWeight != null) prevWeight = avgWeight;

    const weeklyCals = trainingMacros
      ? weeklyCalories(
          trainingMacros.calories,
          restMacros ? restMacros.calories : null,
          trainingDays,
          restDays
        )
      : null;

    return {
      avgWeight,
      changeText,
      trendClass,
      trainingMacros,
      restMacros,
      restEmpty,
      weeklyCals,
      stepsLabel: formatStepsValue(targets?.stepsTarget),
      cardioLabel: formatCardioTarget(targets),
      trainingDays,
      restDays,
      mealCaptured: snap?.updatedAt
        ? formatDateUk(snap.updatedAt)
        : snap?.capturedAt
          ? formatDateUk(snap.capturedAt)
          : null,
    };
  });
}

export function needsMealSnapshot(weekStart: string, saved: RoadmapWeekEntry, hasStarted: boolean): boolean {
  if (!hasStarted) return false;
  const snap = saved?.mealSnapshot;
  if (snap?.training) return false;
  return true;
}

export function needsTargetsSnapshot(
  weekStart: string,
  saved: RoadmapWeekEntry,
  hasStarted: boolean
): boolean {
  if (!hasStarted) return false;
  return !saved?.targetsSnapshot;
}

export function formatMacroLine(totals: MacroSnapshot | null, emptyMessage: string): string {
  if (!totals) return emptyMessage;
  return `C ${roundMacro(totals.carbs)} · P ${roundMacro(totals.protein)} · F ${roundMacro(totals.fat)} · ${roundCals(totals.calories)} kcal`;
}

export { targetsEqual };

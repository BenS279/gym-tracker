import { addDays, mondayOfWeek, parseISO, toISO } from "./dates";
import type { PlanChangesApplyTo } from "./planChangesWeek";

export const PHASE_FAT = "fat_loss";
export const PHASE_GAIN = "muscle_gain";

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

export interface Roadmap {
  startDate: string;
  weekCount: number;
  weeks: Record<string, RoadmapWeekEntry>;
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

export function formatDateUk(iso: string): string {
  const d = parseISO(iso);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

export function monthNumber(weekNumber: number): number {
  return Math.ceil(weekNumber / 4);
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
      notes: saved.notes ?? "",
      mealSnapshot: saved.mealSnapshot ?? null,
      targetsSnapshot: saved.targetsSnapshot ?? null,
    });
  }
  return weeks;
}

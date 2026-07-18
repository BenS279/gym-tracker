import { apiFetch } from "../api/client";
import { kgToLiftDisplay, weightUnitLabel } from "./units";
import type { BodyweightUnit, WeightUnit } from "./units";

export type { WeightUnit, BodyweightUnit } from "./units";
export type DayType = "workout" | "rest";

export interface Exercise {
  id: number;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
}

export interface ProgramSummary {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
  dayCount: number;
}

export interface ProgramDaySummary {
  id: number;
  name: string;
  dayType: DayType;
  sortOrder: number;
}

export interface PrescribedSet {
  id?: number;
  setNumber: number;
  repMin: number;
  repMax: number;
}

export interface ProgramDayExercise {
  id?: number;
  exerciseId: number;
  exerciseName: string;
  muscleGroup: string;
  restSeconds: number;
  sortOrder: number;
  notesTemplate: string | null;
  repRangeText?: string | null;
  sets: PrescribedSet[];
}

export interface ProgramDayDetail extends ProgramDaySummary {
  exercises: ProgramDayExercise[];
}

export interface WorkoutPreferences {
  weightUnit: WeightUnit;
  bodyweightUnit: BodyweightUnit;
  activeProgramId: number | null;
  defaultRestSeconds: number;
}

export interface LastSetSnapshot {
  setNumber: number;
  weightKg: number | null;
  reps: number | null;
  notes?: string | null;
}

export interface SessionSetLog {
  id: number;
  setNumber: number;
  weightKg: number | null;
  weightDisplay: number | null;
  reps: number | null;
  completed: boolean;
  completedAt: string | null;
  notes: string | null;
}

export interface SessionExercise {
  id: number;
  exerciseId: number;
  exerciseName: string;
  muscleGroup: string;
  sortOrder: number;
  notes: string | null;
  restSeconds: number;
  repRangeText: string | null;
  repMin: number | null;
  repMax: number | null;
  lastTime: LastSetSnapshot[];
  sets: SessionSetLog[];
}

export interface CompletedSessionSummary {
  id: number;
  dayName: string;
  programName: string;
  completedAt: string;
  elapsedSeconds: number;
}

export async function fetchCompletedSessions(limit = 20) {
  const capped = Math.min(50, Math.max(1, limit));
  const data = await apiFetch<{ sessions: CompletedSessionSummary[] }>(
    `/workout-sessions.php?limit=${capped}`
  );
  return data.sessions ?? [];
}

export interface WorkoutSessionPayload {
  session: {
    id: number;
    programId: number;
    programDayId: number;
    programName: string;
    dayName: string;
    status: string;
    startedAt: string;
    elapsedSeconds: number;
    sessionNotes: string | null;
  };
  exercises: SessionExercise[];
  weightUnit: WeightUnit;
}

export const MUSCLE_GROUPS = [
  "chest",
  "back",
  "shoulders",
  "legs",
  "arms",
  "core",
  "full body",
  "other",
] as const;

export function weightLabel(unit: WeightUnit): string {
  return weightUnitLabel(unit);
}

export async function fetchExercises(filters?: { muscle?: string }) {
  const q = new URLSearchParams();
  if (filters?.muscle) q.set("muscle", filters.muscle);
  const suffix = q.toString() ? `?${q}` : "";
  const data = await apiFetch<{ exercises: Exercise[] }>(`/exercises.php${suffix}`);
  return data.exercises ?? [];
}

export async function saveExercise(payload: Record<string, unknown>) {
  if (payload.id) {
    return apiFetch<{ exercise: Exercise }>("/exercises.php", { method: "PUT", body: payload });
  }
  return apiFetch<{ exercise: Exercise }>("/exercises.php", { method: "POST", body: payload });
}

export async function deleteExercise(id: number) {
  return apiFetch(`/exercises.php?id=${id}`, { method: "DELETE" });
}

export async function fetchPrograms() {
  const data = await apiFetch<{ programs: ProgramSummary[] }>("/workout-programs.php");
  return data.programs ?? [];
}

export async function fetchProgram(programId: number, dayId?: number) {
  const q = new URLSearchParams({ id: String(programId) });
  if (dayId) q.set("dayId", String(dayId));
  return apiFetch<{
    program: ProgramSummary;
    days?: ProgramDaySummary[];
    day?: ProgramDayDetail;
  }>(`/workout-programs.php?${q}`);
}

export async function saveProgram(payload: Record<string, unknown>) {
  return apiFetch<{ program: ProgramSummary; days: ProgramDaySummary[] }>(
    "/workout-programs.php",
    { method: "POST", body: payload }
  );
}

export async function setActiveProgram(programId: number) {
  return apiFetch("/workout-programs.php?action=setActive", {
    method: "POST",
    body: { programId },
  });
}

export async function deleteProgram(id: number) {
  return apiFetch(`/workout-programs.php?id=${id}`, { method: "DELETE" });
}

/** Default program first, then alphabetical. */
export function sortPrograms(programs: ProgramSummary[]): ProgramSummary[] {
  return [...programs].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}

export async function duplicateProgram(sourceProgramId: number): Promise<ProgramSummary> {
  const data = await fetchProgram(sourceProgramId);
  const daySummaries = data.days ?? [];
  const days: Record<string, unknown>[] = [];

  for (let i = 0; i < daySummaries.length; i++) {
    const d = daySummaries[i]!;
    if (d.dayType === "rest") {
      days.push({
        name: d.name,
        dayType: "rest",
        sortOrder: d.sortOrder ?? i,
        exercises: [],
      });
      continue;
    }

    const detail = await fetchProgram(sourceProgramId, d.id);
    const day = detail.day;
    days.push({
      name: d.name,
      dayType: "workout",
      sortOrder: d.sortOrder ?? i,
      exercises: (day?.exercises ?? []).map((ex, ei) => ({
        exerciseId: ex.exerciseId,
        restSeconds: ex.restSeconds,
        sortOrder: ei,
        notesTemplate: ex.notesTemplate,
        sets: ex.sets.map((s) => ({
          setNumber: s.setNumber,
          repMin: s.repMin,
          repMax: s.repMax,
        })),
      })),
    });
  }

  const copyName = `${data.program.name.trim()} (copy)`;
  const saved = await saveProgram({
    name: copyName,
    description: data.program.description,
    isActive: false,
    days,
  });
  return saved.program;
}

export async function fetchWorkoutPreferences() {
  return apiFetch<{
    preferences: WorkoutPreferences;
    activeProgram: { id: number; name: string } | null;
  }>("/workout-preferences.php");
}

export async function saveWorkoutPreferences(prefs: Partial<WorkoutPreferences>) {
  return apiFetch("/workout-preferences.php", { method: "POST", body: prefs });
}

export async function fetchActiveSession() {
  const data = await apiFetch<WorkoutSessionPayload | { session: null }>(
    "/workout-sessions.php?active=1"
  );
  if ("session" in data && data.session === null) return null;
  return data as WorkoutSessionPayload;
}

export async function fetchWorkoutSession(sessionId: number) {
  return apiFetch<WorkoutSessionPayload>(`/workout-sessions.php?id=${sessionId}`);
}

export async function startWorkout(programDayId: number) {
  return apiFetch<WorkoutSessionPayload>("/workout-sessions.php", {
    method: "POST",
    body: { programDayId },
  });
}

export async function patchSetLog(payload: {
  sessionId: number;
  setLogId: number;
  weight?: number | null;
  reps?: number | null;
  completed: boolean;
  elapsedSeconds?: number;
}) {
  return apiFetch("/workout-sessions.php", {
    method: "PATCH",
    body: {
      sessionId: payload.sessionId,
      setLogId: payload.setLogId,
      weight: payload.weight,
      reps: payload.reps,
      completed: payload.completed,
      elapsedSeconds: payload.elapsedSeconds,
    },
  });
}

export async function patchSetNotes(payload: {
  sessionId: number;
  setLogId: number;
  notes: string;
  elapsedSeconds?: number;
}) {
  return apiFetch("/workout-sessions.php", {
    method: "PATCH",
    body: {
      sessionId: payload.sessionId,
      setLogId: payload.setLogId,
      notes: payload.notes,
      elapsedSeconds: payload.elapsedSeconds,
    },
  });
}

export async function patchExerciseNotes(payload: {
  sessionId: number;
  sessionExerciseId: number;
  notes: string;
  elapsedSeconds?: number;
}) {
  return apiFetch("/workout-sessions.php", {
    method: "PATCH",
    body: payload,
  });
}

export type ReplaceExerciseScope = "session" | "plan";

export async function replaceSessionExercise(payload: {
  sessionId: number;
  sessionExerciseId: number;
  newExerciseId: number;
  scope: ReplaceExerciseScope;
}) {
  return apiFetch<WorkoutSessionPayload>("/workout-sessions.php", {
    method: "PATCH",
    body: {
      sessionId: payload.sessionId,
      replaceExercise: {
        sessionExerciseId: payload.sessionExerciseId,
        newExerciseId: payload.newExerciseId,
        scope: payload.scope,
      },
    },
  });
}

export async function fetchPreviousSessionSummary(programDayId: number) {
  const data = await apiFetch<{
    previous: { volume: number; elapsedSeconds: number } | null;
  }>(`/workout-sessions.php?previousSummaryForDay=${programDayId}`);
  return data.previous;
}

export async function completeWorkout(payload: {
  sessionId: number;
  elapsedSeconds: number;
  sessionNotes?: string;
}) {
  return apiFetch("/workout-sessions.php?action=complete", {
    method: "POST",
    body: { ...payload, action: "complete" },
  });
}

export async function saveSessionElapsed(sessionId: number, elapsedSeconds: number) {
  return apiFetch("/workout-sessions.php", {
    method: "PATCH",
    body: { sessionId, elapsedSeconds },
  });
}

export async function abandonWorkout(sessionId: number, elapsedSeconds?: number) {
  return apiFetch("/workout-sessions.php?action=abandon", {
    method: "POST",
    body: { sessionId, action: "abandon", elapsedSeconds },
  });
}

export function lastSetPlaceholder(
  lastTime: LastSetSnapshot[],
  setNumber: number,
  unit: WeightUnit
): { weight?: string; reps?: string; notes?: string } {
  const last = lastTime.find((l) => l.setNumber === setNumber);
  if (!last) return {};
  const weight =
    last.weightKg != null
      ? String(kgToLiftDisplay(last.weightKg, unit) ?? "")
      : undefined;
  const reps = last.reps != null ? String(last.reps) : undefined;
  const notes = last.notes?.trim() ? last.notes.trim() : undefined;
  return { weight, reps, notes };
}

export function formatLastTime(
  sets: LastSetSnapshot[],
  unit: WeightUnit
): string {
  if (!sets.length) return "";
  return sets
    .map((s) => {
      const w =
        s.weightKg != null
          ? `${kgToLiftDisplay(s.weightKg, unit) ?? "—"}`
          : "—";
      return `${w}×${s.reps ?? "—"}`;
    })
    .join(", ");
}

import { kgToLiftDisplay } from "./units";
import type { LastSetSnapshot, SessionExercise, WeightUnit, WorkoutSessionPayload } from "./workout";

export interface WorkoutPrDetail {
  exerciseName: string;
  setNumber: number;
  weight: number;
  reps: number;
  previousWeight: number | null;
  previousReps: number | null;
}

export interface WorkoutFinishSummary {
  programName: string;
  dayName: string;
  elapsedSeconds: number;
  volume: number;
  prCount: number;
  prs: WorkoutPrDetail[];
  previousVolume: number | null;
  previousElapsedSeconds: number | null;
  weightUnit: WeightUnit;
}

function setVolume(weight: number | null, reps: number | null): number {
  if (weight == null || reps == null || reps <= 0) return 0;
  return Number(weight) * reps;
}

function isPr(
  weight: number,
  reps: number,
  last: LastSetSnapshot | undefined,
  weightUnit: WeightUnit
): boolean {
  if (!last) return true;
  const lastWeight =
    last.weightKg != null ? kgToLiftDisplay(last.weightKg, weightUnit) : null;
  if (lastWeight == null) return true;
  if (weight > lastWeight) return true;
  if (weight === lastWeight && (last.reps == null || reps > last.reps)) return true;
  return false;
}

export function buildWorkoutFinishSummary(
  payload: WorkoutSessionPayload,
  elapsedSeconds: number,
  previousMeta?: { volume: number; elapsedSeconds: number } | null
): WorkoutFinishSummary {
  let volume = 0;
  let previousVolume = 0;
  const prs: WorkoutPrDetail[] = [];

  for (const ex of payload.exercises) {
    for (const last of ex.lastTime) {
      if (last.reps == null) continue;
      const w =
        last.weightKg != null
          ? kgToLiftDisplay(last.weightKg, payload.weightUnit) ?? 0
          : 0;
      previousVolume += setVolume(w, last.reps);
    }

    for (const set of ex.sets) {
      if (!set.completed || set.reps == null) continue;
      const weight = set.weightDisplay ?? set.weightKg;
      if (weight == null) continue;
      volume += setVolume(Number(weight), set.reps);

      const last = ex.lastTime.find((l) => l.setNumber === set.setNumber);
      if (
        isPr(Number(weight), set.reps, last, payload.weightUnit)
      ) {
        const prevWeight =
          last?.weightKg != null
            ? kgToLiftDisplay(last.weightKg, payload.weightUnit)
            : null;
        prs.push({
          exerciseName: ex.exerciseName,
          setNumber: set.setNumber,
          weight: Number(weight),
          reps: set.reps,
          previousWeight: prevWeight,
          previousReps: last?.reps ?? null,
        });
      }
    }
  }

  return {
    programName: payload.session.programName,
    dayName: payload.session.dayName,
    elapsedSeconds,
    volume: Math.round(volume),
    prCount: prs.length,
    prs,
    previousVolume: previousMeta?.volume != null ? Math.round(previousMeta.volume) : previousVolume > 0 ? Math.round(previousVolume) : null,
    previousElapsedSeconds: previousMeta?.elapsedSeconds ?? null,
    weightUnit: payload.weightUnit,
  };
}

export function formatWorkoutDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function formatVolumeDelta(current: number, previous: number | null): string | null {
  if (previous == null || previous <= 0) return null;
  const delta = current - previous;
  if (delta === 0) return "Same as last time";
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta.toLocaleString()} vs last session`;
}

export function formatDurationDelta(current: number, previous: number | null): string | null {
  if (previous == null || previous <= 0) return null;
  const delta = current - previous;
  if (delta === 0) return "Same duration as last time";
  const abs = Math.abs(delta);
  const faster = delta < 0;
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  const label = m > 0 ? `${m}m ${s}s` : `${s}s`;
  return faster ? `${label} faster than last time` : `${label} longer than last time`;
}

const SUMMARY_KEY = "workout_finish_summary_v1";

export async function stashWorkoutFinishSummary(
  sessionId: number,
  summary: WorkoutFinishSummary
): Promise<void> {
  const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
  await AsyncStorage.setItem(`${SUMMARY_KEY}:${sessionId}`, JSON.stringify(summary));
}

export async function readWorkoutFinishSummary(
  sessionId: number
): Promise<WorkoutFinishSummary | null> {
  const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
  const raw = await AsyncStorage.getItem(`${SUMMARY_KEY}:${sessionId}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WorkoutFinishSummary;
  } catch {
    return null;
  }
}

export async function clearWorkoutFinishSummary(sessionId: number): Promise<void> {
  const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
  await AsyncStorage.removeItem(`${SUMMARY_KEY}:${sessionId}`);
}

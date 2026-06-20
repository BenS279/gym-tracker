import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ProgramDaySummary } from "./workout";

const ADVANCE_DAY_STORAGE_KEY = "gymTracker.workout.advanceDayAfterComplete";

/** Monday = 0 … Sunday = 6 (matches program day order in a 7-day plan). */
export function calendarProgramDayIndex(date = new Date()): number {
  const weekday = date.getDay();
  return weekday === 0 ? 6 : weekday - 1;
}

export function sortProgramDays(days: ProgramDaySummary[]): ProgramDaySummary[] {
  return [...days].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

export function isSevenDayProgram(days: ProgramDaySummary[]): boolean {
  return days.length === 7;
}

export function resolveAutoSelectedDayId(
  days: ProgramDaySummary[],
  options: {
    preferNextAfterDayId?: number | null;
    activeSessionDayId?: number | null;
    today?: Date;
  } = {}
): number | null {
  if (!isSevenDayProgram(days)) return null;

  const sorted = sortProgramDays(days);
  if (sorted.length !== 7) return null;

  if (options.activeSessionDayId != null) {
    const sessionDay = sorted.find((day) => day.id === options.activeSessionDayId);
    if (sessionDay) return sessionDay.id;
  }

  if (options.preferNextAfterDayId != null) {
    const completedIndex = sorted.findIndex((day) => day.id === options.preferNextAfterDayId);
    if (completedIndex >= 0) {
      return sorted[(completedIndex + 1) % sorted.length].id;
    }
  }

  const calendarIndex = calendarProgramDayIndex(options.today);
  return sorted[calendarIndex]?.id ?? sorted[0]?.id ?? null;
}

export async function markAdvanceAfterCompletedWorkout(programDayId: number): Promise<void> {
  await AsyncStorage.setItem(ADVANCE_DAY_STORAGE_KEY, String(programDayId));
}

export async function consumeAdvanceAfterCompletedWorkout(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(ADVANCE_DAY_STORAGE_KEY);
    await AsyncStorage.removeItem(ADVANCE_DAY_STORAGE_KEY);
    if (!raw) return null;
    const id = Number(raw);
    return Number.isFinite(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

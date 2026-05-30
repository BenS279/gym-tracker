import { parseISO, toISO, addDays } from "./date";
import * as DevDate from "./devDate";

export interface DailyLogEntry {
  date?: string;
  weightKg?: number | null;
  steps?: number | null;
  cardioCalories?: number | null;
  trainedToday?: boolean | null;
  dailyEnergy?: number | null;
  offplanMeal?: string | null;
  notes?: string | null;
  submittedAt?: string | null;
  [key: string]: unknown;
}

function hasValue(value: unknown): boolean {
  return value != null && value !== "";
}

function isCustomFieldKey(key: string): boolean {
  return /^custom_[a-z0-9]{6,16}$/.test(key);
}

function isMeaningfulCheckIn(entry: DailyLogEntry | null | undefined): boolean {
  if (!entry || !entry.date) return false;

  if (hasValue(entry.weightKg)) return true;
  if (hasValue(entry.steps)) return true;
  if (hasValue(entry.cardioCalories)) return true;
  if (entry.trainedToday != null) return true;
  if (hasValue(entry.dailyEnergy)) return true;
  if (hasValue(entry.offplanMeal) && String(entry.offplanMeal).trim() !== "") return true;
  if (hasValue(entry.notes) && String(entry.notes).trim() !== "") return true;

  return Object.keys(entry).some((key) => {
    if (!isCustomFieldKey(key)) return false;
    const value = entry[key];
    return value != null && value !== "";
  });
}

function normalizeEntryDate(entry: DailyLogEntry | null | undefined): string | null {
  if (!entry || entry.date == null) return null;
  const raw = String(entry.date).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

export function countsForStreak(entry: DailyLogEntry | null | undefined): boolean {
  if (!entry || !normalizeEntryDate(entry)) return false;
  if (entry.submittedAt != null && entry.submittedAt !== "") return true;
  return isMeaningfulCheckIn(entry);
}

function checkInDates(entries: DailyLogEntry[]): Set<string> {
  const set = new Set<string>();
  (entries || []).forEach((entry) => {
    const date = normalizeEntryDate(entry);
    if (date && countsForStreak(entry)) {
      set.add(date);
    }
  });
  return set;
}

export interface StreakResult {
  streak: number;
  checkedInToday: boolean;
}

export async function computeStreak(entries: DailyLogEntry[]): Promise<StreakResult> {
  const todayIso = await DevDate.todayISO();
  const dates = checkInDates(entries);

  // Future-dated rows (e.g. dev testing) must not affect the live streak.
  for (const date of dates) {
    if (date > todayIso) {
      dates.delete(date);
    }
  }

  if (!dates.size) {
    return { streak: 0, checkedInToday: false };
  }

  const today = parseISO(todayIso);
  const yesterdayIso = toISO(addDays(today, -1));
  const checkedInToday = dates.has(todayIso);

  let anchorIso: string | null = null;
  if (checkedInToday) {
    anchorIso = todayIso;
  } else if (dates.has(yesterdayIso)) {
    anchorIso = yesterdayIso;
  } else {
    return { streak: 0, checkedInToday: false };
  }

  let streak = 0;
  let cursor = parseISO(anchorIso);
  while (dates.has(toISO(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return { streak, checkedInToday };
}

export function streakMessage(streak: number, checkedInToday: boolean): string {
  if (streak <= 0) {
    return "Check in today to start your streak.";
  }
  if (!checkedInToday) {
    return `Check in today to keep your ${streak}-day streak going.`;
  }
  if (streak === 1) {
    return "You've checked in today. Come back tomorrow to build your streak.";
  }
  return `You've checked in ${streak} days in a row. Consistency is building results.`;
}

export function ringProgress(streak: number): number {
  const goal = 7;
  if (streak <= 0) return 0;
  return Math.min(100, Math.round((Math.min(streak, goal) / goal) * 100));
}

export { isMeaningfulCheckIn };

import { apiFetch } from "../api/client";
import { type DailyLogEntry } from "./dailyFormConfig";
import { addDays, getCurrentWeekStart, getWeekDates, toISO } from "./date";
import { computeStreak, countsForStreak, type DailyLogEntry as StreakEntry } from "./homeStreak";
import {
  CompletedSessionSummary,
  fetchCompletedSessions,
  fetchWorkoutPreferences,
} from "./workout";

export interface ProgressPoint {
  label: string;
  weekStart: string;
  value: number | null;
}

export interface ProfileProgress {
  weight: ProgressPoint[];
  steps: ProgressPoint[];
  workouts: ProgressPoint[];
}

export interface ProfileStats {
  displayName: string;
  memberSince: string | null;
  streak: number;
  checkedInToday: boolean;
  totalCheckIns: number;
  avgSteps: string;
  activeProgramName: string | null;
  workoutsCompleted: number;
  totalWorkoutMinutes: number;
  recentWorkouts: CompletedSessionSummary[];
  progress: ProfileProgress;
}

const PROGRESS_WEEKS = 8;

function entriesByDateMap(entries: DailyLogEntry[]): Record<string, DailyLogEntry> {
  const map: Record<string, DailyLogEntry> = {};
  entries.forEach((entry) => {
    if (entry?.date) map[String(entry.date).slice(0, 10)] = entry;
  });
  return map;
}

function formatMemberSince(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso.slice(0, 10));
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

function earliestDate(entries: DailyLogEntry[], sessions: CompletedSessionSummary[]): string | null {
  const dates: string[] = [];
  entries.forEach((entry) => {
    const date = entry?.date ? String(entry.date).slice(0, 10) : null;
    if (date) dates.push(date);
  });
  sessions.forEach((session) => {
    if (session.completedAt) dates.push(String(session.completedAt).slice(0, 10));
  });
  if (!dates.length) return null;
  return dates.sort()[0];
}

function average(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function formatStepsAvg(values: number[]): string {
  const avg = average(values);
  if (avg == null) return "—";
  return String(Math.round(avg));
}

function buildProgressSeries(
  entriesByDate: Record<string, DailyLogEntry>,
  sessions: CompletedSessionSummary[],
  currentWeekStart: Date
): ProfileProgress {
  const weight: ProgressPoint[] = [];
  const steps: ProgressPoint[] = [];
  const workouts: ProgressPoint[] = [];

  for (let offset = PROGRESS_WEEKS - 1; offset >= 0; offset -= 1) {
    const weekStart = addDays(currentWeekStart, -7 * offset);
    const weekStartIso = toISO(weekStart);
    const dates = getWeekDates(weekStart);
    const weekEntries = dates.map((date) => entriesByDate[date]).filter(Boolean);

    const weightValues = weekEntries
      .map((entry) => entry?.weightKg)
      .filter((value): value is number => value != null && value !== "" && Number.isFinite(Number(value)))
      .map(Number)
      .filter((value) => value >= 25 && value <= 400);

    const stepValues = weekEntries
      .map((entry) => entry?.steps)
      .filter((value): value is number => value != null && value !== "" && Number.isFinite(Number(value)))
      .map(Number)
      .filter((value) => value >= 0);

    const workoutCount = sessions.filter((session) => {
      const date = String(session.completedAt).slice(0, 10);
      return dates.includes(date);
    }).length;

    const label = weekStart.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

    weight.push({ label, weekStart: weekStartIso, value: average(weightValues) });
    steps.push({ label, weekStart: weekStartIso, value: average(stepValues) });
    workouts.push({ label, weekStart: weekStartIso, value: workoutCount });
  }

  return { weight, steps, workouts };
}

export async function buildProfileStats(): Promise<ProfileStats> {
  const weekStart = getCurrentWeekStart();

  const [logData, workoutPrefs, sessions] = await Promise.all([
    apiFetch<{ entries: DailyLogEntry[] }>("/daily-log.php"),
    fetchWorkoutPreferences().catch(() => ({
      preferences: {
        weightUnit: "kg" as const,
        bodyweightUnit: "kg" as const,
        activeProgramId: null,
        defaultRestSeconds: 90,
      },
      activeProgram: null,
    })),
    fetchCompletedSessions(50).catch(() => [] as CompletedSessionSummary[]),
  ]);

  const entries = logData.entries || [];
  const entriesByDate = entriesByDateMap(entries);
  const streakEntries = entries as StreakEntry[];
  const { streak, checkedInToday } = await computeStreak(streakEntries);
  const totalCheckIns = streakEntries.filter((entry) => countsForStreak(entry)).length;

  const weekDates = getWeekDates(weekStart);
  const stepValues = weekDates
    .map((date) => entriesByDate[date]?.steps)
    .filter((value): value is number => value != null && value !== "" && Number.isFinite(Number(value)))
    .map(Number);

  const totalWorkoutMinutes = Math.round(
    sessions.reduce((sum, session) => sum + (session.elapsedSeconds || 0), 0) / 60
  );

  return {
    displayName: "Guest Athlete",
    memberSince: formatMemberSince(earliestDate(entries, sessions)),
    streak,
    checkedInToday,
    totalCheckIns,
    avgSteps: formatStepsAvg(stepValues),
    activeProgramName: workoutPrefs.activeProgram?.name ?? null,
    workoutsCompleted: sessions.length,
    totalWorkoutMinutes,
    recentWorkouts: sessions.slice(0, 5),
    progress: buildProgressSeries(entriesByDate, sessions, weekStart),
  };
}

export function formatWorkoutDuration(seconds: number): string {
  const totalMinutes = Math.max(0, Math.round(seconds / 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

export function formatWorkoutWhen(iso: string): string {
  const raw = String(iso).slice(0, 10);
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

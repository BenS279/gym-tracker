import type { CoachCheckInSubmission, DailyLogEntry } from "../types/dailyLog";

export function parseDailyLogEntry(raw: Record<string, unknown>): DailyLogEntry {
  return {
    date: String(raw.date ?? "").slice(0, 10),
    weightKg: raw.weightKg != null ? Number(raw.weightKg) : null,
    steps: raw.steps != null ? Number(raw.steps) : null,
    cardioCalories: raw.cardioCalories != null ? Number(raw.cardioCalories) : null,
    trainedToday:
      raw.trainedToday === true ? true : raw.trainedToday === false ? false : null,
    offplanMeal: raw.offplanMeal != null ? String(raw.offplanMeal) : null,
    dailyEnergy: raw.dailyEnergy != null ? Number(raw.dailyEnergy) : null,
    notes: raw.notes != null ? String(raw.notes) : null,
    submittedAt: raw.submittedAt != null ? String(raw.submittedAt) : null,
    customFieldsJson: raw.customFieldsJson,
  };
}

export function submissionKey(clientId: string, date: string): string {
  return `${clientId}:${date}`;
}

export function formatDateUk(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return iso;
  return `${Number(d)}/${Number(m)}/${Number(y)}`;
}

export function formatRelativeSubmitted(submittedAt: string | null): string {
  if (!submittedAt) return "Not submitted";
  const normalized = submittedAt.includes("T")
    ? submittedAt
    : submittedAt.replace(" ", "T") + "Z";
  const then = new Date(normalized).getTime();
  if (Number.isNaN(then)) return submittedAt;
  const diffMin = Math.floor((Date.now() - then) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay} days ago`;
  return formatDateUk(submittedAt);
}

export function sortEntriesByDateDesc(entries: DailyLogEntry[]): DailyLogEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}

export function isSubmitted(entry: DailyLogEntry): boolean {
  return Boolean(entry.submittedAt?.trim());
}

export type CheckInListItem = CoachCheckInSubmission & { key: string };

export function toCheckInListItems(submissions: CoachCheckInSubmission[]): CheckInListItem[] {
  return submissions.map((s) => ({
    ...s,
    key: submissionKey(s.clientId, s.date),
  }));
}

export function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function toISO(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseISO(iso: string): Date {
  const parts = String(iso).slice(0, 10).split("-");
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

export function mondayOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function formatWeekRange(start: Date): string {
  const end = addDays(start, 6);
  const startDay = start.getDate();
  const endDay = end.getDate();
  const endMonth = end.toLocaleString("en-GB", { month: "short" });
  const year = end.getFullYear();
  if (start.getMonth() === end.getMonth()) {
    return `${startDay} - ${endDay} ${endMonth}, ${year}`;
  }
  const startMonth = start.toLocaleString("en-GB", { month: "short" });
  return `${startDay} ${startMonth} - ${endDay} ${endMonth}, ${year}`;
}

export function formatDayOfWeek(dateKey: string): string {
  const parts = String(dateKey).slice(0, 10).split("-").map(Number);
  if (parts.length !== 3) return String(dateKey);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString("en-GB", { weekday: "long" });
}

export const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function getWeekDates(start: Date): string[] {
  return DAY_LABELS.map((_, i) => toISO(addDays(start, i)));
}

export function getCurrentWeekStart(): Date {
  const now = new Date();
  const monday = mondayOfWeek(now);
  monday.setHours(0, 1, 0, 0);
  if (now < monday) {
    monday.setDate(monday.getDate() - 7);
  }
  return monday;
}

export function isInWeek(dateKey: string, start: Date): boolean {
  return getWeekDates(start).includes(String(dateKey).slice(0, 10));
}

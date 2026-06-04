import { addDays, mondayOfWeek, parseISO, toISO } from "./dates";

export type PlanChangesApplyTo = "current_week" | "next_week";

export function normalizePlanChangesApplyTo(value: unknown): PlanChangesApplyTo {
  return value === "next_week" ? "next_week" : "current_week";
}

function weekStartForRoadmap(roadmapStartDate: string, dateIso: string): string {
  const start = mondayOfWeek(parseISO(roadmapStartDate));
  const target = parseISO(dateIso);
  const diffMs = target.getTime() - start.getTime();
  const weekIndex = Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000));
  const idx = Math.max(0, weekIndex);
  return toISO(addDays(start, idx * 7));
}

export function resolvePlanChangesWeekStart(
  roadmapStartDate: string,
  dateIso: string,
  applyTo: PlanChangesApplyTo = "current_week"
): string {
  const current = weekStartForRoadmap(roadmapStartDate, dateIso);
  if (applyTo === "current_week") return current;
  return toISO(addDays(parseISO(current), 7));
}

export function formatPlanChangesWeekUk(weekStartIso: string): string {
  const [y, m, d] = weekStartIso.split("-");
  return `${Number(d)}/${Number(m)}/${Number(y)}`;
}

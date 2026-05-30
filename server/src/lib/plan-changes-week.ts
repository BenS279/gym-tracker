import { weekStartForDate } from "./dates.js";

export type PlanChangesApplyTo = "current_week" | "next_week";

export function normalizePlanChangesApplyTo(value: unknown): PlanChangesApplyTo {
  return value === "next_week" ? "next_week" : "current_week";
}

function addDaysIso(iso: string, days: number): string {
  const dt = new Date(`${iso}T12:00:00`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function resolvePlanChangesWeekStart(
  roadmapStartDate: string,
  dateIso: string,
  applyTo: PlanChangesApplyTo = "current_week"
): string {
  const current = weekStartForDate(roadmapStartDate, dateIso);
  if (applyTo === "current_week") return current;
  return addDaysIso(current, 7);
}

export function planChangesApplyToFromRoadmap(roadmap: {
  planChangesApplyTo?: unknown;
}): PlanChangesApplyTo {
  return normalizePlanChangesApplyTo(roadmap?.planChangesApplyTo);
}

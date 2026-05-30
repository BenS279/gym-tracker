import { addDays, parseISO, toISO } from "./date";
import { weekStartForRoadmap } from "./roadmapMealSync";

export type PlanChangesApplyTo = "current_week" | "next_week";

export function normalizePlanChangesApplyTo(value: unknown): PlanChangesApplyTo {
  return value === "next_week" ? "next_week" : "current_week";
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

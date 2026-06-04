import {
  formatPlanChangesWeekUk,
  normalizePlanChangesApplyTo,
  resolvePlanChangesWeekStart,
  type PlanChangesApplyTo,
} from "../../lib/roadmap/planChangesWeek";

type Props = {
  roadmapStartDate: string;
  todayIso: string;
  value: unknown;
  onChange: (applyTo: PlanChangesApplyTo) => void;
};

export function PlanChangesApplyToggle({
  roadmapStartDate,
  todayIso,
  value,
  onChange,
}: Props) {
  const applyTo = normalizePlanChangesApplyTo(value);
  const currentWeek = resolvePlanChangesWeekStart(roadmapStartDate, todayIso, "current_week");
  const nextWeek = resolvePlanChangesWeekStart(roadmapStartDate, todayIso, "next_week");

  return (
    <div className="roadmap-plan-apply">
      <p className="we-muted roadmap-plan-apply-lead">
        Meals, cardio, steps, and workout plan updates apply to the roadmap week starting:
      </p>
      <div className="roadmap-plan-apply-row">
        <button
          type="button"
          className={`roadmap-plan-apply-btn${applyTo === "current_week" ? " is-selected" : ""}`}
          onClick={() => onChange("current_week")}
        >
          <span className="roadmap-plan-apply-title">This week</span>
          <span className="we-muted">From {formatPlanChangesWeekUk(currentWeek)}</span>
        </button>
        <button
          type="button"
          className={`roadmap-plan-apply-btn${applyTo === "next_week" ? " is-selected" : ""}`}
          onClick={() => onChange("next_week")}
        >
          <span className="roadmap-plan-apply-title">Next week</span>
          <span className="we-muted">From {formatPlanChangesWeekUk(nextWeek)}</span>
        </button>
      </div>
    </div>
  );
}

import {
  BuiltWeek,
  ComputedWeek,
  formatDateUk,
  formatWeightKg,
  monthNumber,
  PHASE_FAT,
  PHASE_GAIN,
  phaseSelectColors,
  type RoadmapPhase,
} from "../../lib/roadmap/coachingRoadmap";
import type { BodyweightUnit } from "../../lib/roadmap/units";
import { DaysPerWeekControl } from "./DaysPerWeekControl";
import { RoadmapMacroStrip } from "./RoadmapMacroStrip";

type Props = {
  week: BuiltWeek;
  computed: ComputedWeek;
  bodyweightUnit: BodyweightUnit;
  onPhaseChange: (weekStart: string, phase: RoadmapPhase) => void;
  onTrainingDaysChange: (weekStart: string, days: number) => void;
  onRestDaysChange: (weekStart: string, days: number) => void;
  onNotesChange: (weekStart: string, notes: string) => void;
};

function trendClassName(trendClass: ComputedWeek["trendClass"]) {
  if (trendClass === "roadmap-good") return "roadmap-trend-good";
  if (trendClass === "roadmap-bad") return "roadmap-trend-bad";
  return "";
}

export function RoadmapWeekCard({
  week,
  computed,
  bodyweightUnit,
  onPhaseChange,
  onTrainingDaysChange,
  onRestDaysChange,
  onNotesChange,
}: Props) {
  const trend = trendClassName(computed.trendClass);
  const fatColors = phaseSelectColors(PHASE_FAT);
  const gainColors = phaseSelectColors(PHASE_GAIN);

  return (
    <div className="roadmap-week-card panel">
      <div className="roadmap-week-head">
        <h3 className="roadmap-week-title">
          Week {week.weekNumber} · {formatDateUk(week.weekStart)}
        </h3>
        <span className="roadmap-month-pill">Month {monthNumber(week.weekNumber)}</span>
      </div>

      <div className="roadmap-phase-wrap">
        <span className="roadmap-field-label">Phase</span>
        <div className="roadmap-phase-row">
          <button
            type="button"
            className={`roadmap-phase-btn${week.phase === PHASE_FAT ? " is-active" : ""}`}
            style={
              week.phase === PHASE_FAT
                ? { backgroundColor: fatColors.backgroundColor, color: fatColors.color }
                : undefined
            }
            onClick={() => onPhaseChange(week.weekStart, PHASE_FAT)}
          >
            FAT LOSS
          </button>
          <button
            type="button"
            className={`roadmap-phase-btn${week.phase === PHASE_GAIN ? " is-active" : ""}`}
            style={
              week.phase === PHASE_GAIN
                ? { backgroundColor: gainColors.backgroundColor, color: gainColors.color }
                : undefined
            }
            onClick={() => onPhaseChange(week.weekStart, PHASE_GAIN)}
          >
            MUSCLE GAIN
          </button>
        </div>
      </div>

      <div className="roadmap-metrics">
        <div className="roadmap-metric">
          <span className="roadmap-metric-label">BW (avg)</span>
          <span className={`roadmap-metric-value ${trend}`}>
            {formatWeightKg(computed.avgWeight, bodyweightUnit)}
          </span>
        </div>
        <div className="roadmap-metric">
          <span className="roadmap-metric-label">Change</span>
          <span className={`roadmap-metric-value ${trend}`}>{computed.changeText}</span>
        </div>
        <div className="roadmap-metric">
          <span className="roadmap-metric-label">Weekly cals</span>
          <span className="roadmap-metric-value">
            {computed.weeklyCals != null ? String(computed.weeklyCals) : "—"}
          </span>
        </div>
        <div className="roadmap-metric">
          <span className="roadmap-metric-label">Daily steps</span>
          <span className="roadmap-metric-value">{computed.stepsLabel}</span>
        </div>
        <div className="roadmap-metric">
          <span className="roadmap-metric-label">Cardio target</span>
          <span className="roadmap-metric-value">{computed.cardioLabel}</span>
        </div>
      </div>

      <div className="roadmap-nutrition-block">
        <div className="roadmap-nutrition-row">
          <div className="roadmap-nutrition-col">
            <div className="roadmap-nutrition-head">
              <span className="roadmap-nutrition-type">Training</span>
              <DaysPerWeekControl
                value={week.trainingDays}
                onChange={(days) => onTrainingDaysChange(week.weekStart, days)}
              />
            </div>
            <RoadmapMacroStrip
              macros={computed.trainingMacros}
              empty={!computed.trainingMacros}
              emptyText="Pending"
            />
          </div>
          <div className="roadmap-nutrition-divider" aria-hidden />
          <div className="roadmap-nutrition-col">
            <div className="roadmap-nutrition-head">
              <span className="roadmap-nutrition-type">Rest</span>
              <DaysPerWeekControl
                value={computed.restDays}
                onChange={(days) => onRestDaysChange(week.weekStart, days)}
              />
            </div>
            <RoadmapMacroStrip
              macros={computed.restMacros}
              empty={computed.restEmpty}
              emptyText="Not set"
            />
          </div>
        </div>
      </div>

      <div className="roadmap-notes-wrap">
        <label className="roadmap-field-label">
          Notes
          <textarea
            className="we-input roadmap-notes"
            rows={3}
            maxLength={500}
            value={week.notes}
            placeholder="Notes"
            onChange={(e) => onNotesChange(week.weekStart, e.target.value)}
          />
        </label>
        {computed.mealCaptured ? (
          <p className="we-muted roadmap-meal-captured">Meals updated {computed.mealCaptured}</p>
        ) : null}
      </div>
    </div>
  );
}

import { Fragment } from "react";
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

type Props = {
  weeks: BuiltWeek[];
  computed: ComputedWeek[];
  bodyweightUnit: BodyweightUnit;
  onPhaseChange: (weekStart: string, phase: RoadmapPhase) => void;
  onTrainingDaysChange: (weekStart: string, days: number) => void;
  onRestDaysChange: (weekStart: string, days: number) => void;
  onNotesChange: (weekStart: string, notes: string) => void;
};

function macroCell(val: number | null | undefined, empty: boolean): string {
  if (empty || val == null) return "—";
  return String(Math.round(Number(val)));
}

function trendClassName(trendClass: ComputedWeek["trendClass"]) {
  if (trendClass === "roadmap-good") return "roadmap-trend-good";
  if (trendClass === "roadmap-bad") return "roadmap-trend-bad";
  return "";
}

export function RoadmapTable({
  weeks,
  computed,
  bodyweightUnit,
  onPhaseChange,
  onTrainingDaysChange,
  onRestDaysChange,
  onNotesChange,
}: Props) {
  return (
    <div className="roadmap-table-wrap">
      <table className="roadmap-table">
        <thead>
          <tr>
            {[
              "Months",
              "Date",
              "Week",
              "Phase",
              "BW (KG)",
              "% Change",
              "Rotation",
              "Days",
              "C",
              "P",
              "F",
              "Cals",
              "Weekly Cals",
              "Daily Steps",
              "Cardio",
              "Notes",
            ].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, idx) => {
            const c = computed[idx];
            const showMonth = week.weekNumber % 4 === 1;
            const phaseColors = phaseSelectColors(week.phase);
            const trend = trendClassName(c.trendClass);

            return (
              <Fragment key={week.weekStart}>
                <tr>
                  {showMonth ? (
                    <td rowSpan={8} className="roadmap-month-cell">
                      MONTH {monthNumber(week.weekNumber)}
                    </td>
                  ) : null}
                  <td rowSpan={2}>{formatDateUk(week.weekStart)}</td>
                  <td rowSpan={2}>{week.weekNumber}</td>
                  <td rowSpan={2} className="roadmap-phase-cell">
                    <select
                      className="roadmap-phase-select"
                      value={week.phase}
                      style={{
                        backgroundColor: phaseColors.backgroundColor,
                        color: phaseColors.color,
                      }}
                      onChange={(e) =>
                        onPhaseChange(week.weekStart, e.target.value as RoadmapPhase)
                      }
                    >
                      <option value={PHASE_FAT}>FAT LOSS</option>
                      <option value={PHASE_GAIN}>MUSCLE GAIN</option>
                    </select>
                  </td>
                  <td rowSpan={2} className={trend}>
                    {formatWeightKg(c.avgWeight, bodyweightUnit)}
                  </td>
                  <td rowSpan={2} className={trend}>
                    {c.changeText}
                  </td>
                  <td className="roadmap-rotation-label">TRAINING</td>
                  <td>
                    <input
                      type="number"
                      className="roadmap-days-input-table we-input"
                      min={0}
                      max={7}
                      value={week.trainingDays}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, "").slice(0, 1);
                        if (raw === "") return;
                        const n = Number(raw);
                        if (Number.isFinite(n)) {
                          onTrainingDaysChange(
                            week.weekStart,
                            Math.min(7, Math.max(0, Math.round(n)))
                          );
                        }
                      }}
                    />
                  </td>
                  <td>{macroCell(c.trainingMacros?.carbs, !c.trainingMacros)}</td>
                  <td>{macroCell(c.trainingMacros?.protein, !c.trainingMacros)}</td>
                  <td>{macroCell(c.trainingMacros?.fat, !c.trainingMacros)}</td>
                  <td>{macroCell(c.trainingMacros?.calories, !c.trainingMacros)}</td>
                  <td rowSpan={2}>{c.weeklyCals ?? "—"}</td>
                  <td rowSpan={2}>{c.stepsLabel}</td>
                  <td rowSpan={2}>{c.cardioLabel}</td>
                  <td rowSpan={2} className="roadmap-notes-cell">
                    <textarea
                      className="we-input roadmap-notes-table"
                      rows={2}
                      maxLength={500}
                      value={week.notes}
                      placeholder="Notes"
                      onChange={(e) => onNotesChange(week.weekStart, e.target.value)}
                    />
                    {c.mealCaptured ? (
                      <p className="we-muted roadmap-snapshot-hint">
                        Meals updated {c.mealCaptured}
                      </p>
                    ) : null}
                  </td>
                </tr>
                <tr>
                  <td className="roadmap-rotation-label">REST</td>
                  <td>
                    <input
                      type="number"
                      className="roadmap-days-input-table we-input"
                      min={0}
                      max={7}
                      value={c.restDays}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, "").slice(0, 1);
                        if (raw === "") return;
                        const n = Number(raw);
                        if (Number.isFinite(n)) {
                          onRestDaysChange(
                            week.weekStart,
                            Math.min(7, Math.max(0, Math.round(n)))
                          );
                        }
                      }}
                    />
                  </td>
                  <td>{macroCell(c.restMacros?.carbs, c.restEmpty)}</td>
                  <td>{macroCell(c.restMacros?.protein, c.restEmpty)}</td>
                  <td>{macroCell(c.restMacros?.fat, c.restEmpty)}</td>
                  <td>{macroCell(c.restMacros?.calories, c.restEmpty)}</td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

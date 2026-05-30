import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import {
  BuiltWeek,
  ComputedWeek,
  formatDateUk,
  formatWeightKg,
  monthNumber,
  phaseSelectColors,
  PHASE_FAT,
  PHASE_GAIN,
  RoadmapPhase,
} from "../lib/coachingRoadmap";
import { useColors, useTheme } from "../theme/ThemeContext";
import { useUnits } from "../theme/UnitsContext";

interface RoadmapTableProps {
  weeks: BuiltWeek[];
  computed: ComputedWeek[];
  onPhaseChange: (weekStart: string, phase: RoadmapPhase) => void;
  onTrainingDaysChange: (weekStart: string, days: number) => void;
  onRestDaysChange: (weekStart: string, days: number) => void;
  onNotesChange: (weekStart: string, notes: string) => void;
}

function macroCell(val: number | null | undefined, empty: boolean): string {
  if (empty || val == null) return "—";
  return String(Math.round(Number(val)));
}

function trendColor(trendClass: ComputedWeek["trendClass"]): string {
  if (trendClass === "roadmap-good") return "#22c55e";
  if (trendClass === "roadmap-bad") return "#f87171";
  return "inherit";
}

export function RoadmapTable(props: RoadmapTableProps) {
  if (Platform.OS !== "web") {
    return null;
  }

  return <RoadmapWebTable {...props} />;
}

function RoadmapWebTable({
  weeks,
  computed,
  onPhaseChange,
  onTrainingDaysChange,
  onRestDaysChange,
  onNotesChange,
}: RoadmapTableProps) {
  const colors = useColors();
  const { settings } = useTheme();
  const { bodyweightUnit } = useUnits();
  const cellBg =
    settings.mode === "light" ? "rgba(255, 255, 255, 0.65)" : "rgba(0, 0, 0, 0.1)";

  const tableStyle = {
    width: "100%",
    minWidth: 1100,
    borderCollapse: "collapse" as const,
    fontSize: 13,
  };

  const thStyle = {
    background: "rgba(59, 130, 246, 0.35)",
    color: colors.text,
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase" as const,
    border: `1px solid ${colors.border}`,
    padding: "8px 10px",
    textAlign: "center" as const,
  };

  const tdStyle = {
    background: cellBg,
    border: `1px solid ${colors.border}`,
    padding: "8px 10px",
    verticalAlign: "middle" as const,
    textAlign: "center" as const,
    color: colors.text,
  };

  return (
    <View style={styles.wrap}>
      {/* @ts-expect-error RN Web table element */}
      <table className="roadmap-table" style={tableStyle}>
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
              <th key={h} style={thStyle}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, idx) => {
            const c = computed[idx];
            const showMonth = week.weekNumber % 4 === 1;
            const phaseClass =
              week.phase === PHASE_GAIN ? "roadmap-phase-select--gain" : "roadmap-phase-select--fat";
            const phaseColors = phaseSelectColors(week.phase);

            return (
              <React.Fragment key={week.weekStart}>
                <tr>
                  {showMonth ? (
                    <td rowSpan={8} style={{ ...tdStyle, writingMode: "vertical-rl", transform: "rotate(180deg)", fontWeight: 800, fontSize: 12, background: colors.panel, minWidth: 36 }}>
                      MONTH {monthNumber(week.weekNumber)}
                    </td>
                  ) : null}
                  <td rowSpan={2} style={tdStyle}>
                    {formatDateUk(week.weekStart)}
                  </td>
                  <td rowSpan={2} style={tdStyle}>
                    {week.weekNumber}
                  </td>
                  <td rowSpan={2} style={{ ...tdStyle, minWidth: 130, padding: 4 }}>
                    <select
                      value={week.phase}
                      onChange={(e) => onPhaseChange(week.weekStart, e.target.value as RoadmapPhase)}
                      className={`roadmap-phase-select ${phaseClass}`}
                      style={{
                        width: "100%",
                        minWidth: 120,
                        fontWeight: 700,
                        fontSize: 12,
                        textAlign: "center",
                        border: "none",
                        borderRadius: 8,
                        padding: "8px 4px",
                        background: phaseColors.backgroundColor,
                        color: phaseColors.color,
                        cursor: "pointer",
                      }}
                    >
                      <option value={PHASE_FAT}>FAT LOSS</option>
                      <option value={PHASE_GAIN}>MUSCLE GAIN</option>
                    </select>
                  </td>
                  <td
                    rowSpan={2}
                    className={c.trendClass}
                    style={{ ...tdStyle, color: trendColor(c.trendClass), fontWeight: 600 }}
                  >
                    {formatWeightKg(c.avgWeight, bodyweightUnit)}
                  </td>
                  <td
                    rowSpan={2}
                    className={c.trendClass}
                    style={{ ...tdStyle, color: trendColor(c.trendClass), fontWeight: 600 }}
                  >
                    {c.changeText}
                  </td>
                  <td style={{ ...tdStyle, fontWeight: 650 }}>TRAINING</td>
                  <td style={tdStyle}>
                    <input
                      type="number"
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
                      style={{
                        width: 56,
                        textAlign: "center",
                        borderRadius: 8,
                        border: `1px solid ${colors.border}`,
                        background: colors.inputBg,
                        color: colors.text,
                        padding: "4px 6px",
                      }}
                    />
                  </td>
                  <td style={tdStyle}>{macroCell(c.trainingMacros?.carbs, !c.trainingMacros)}</td>
                  <td style={tdStyle}>{macroCell(c.trainingMacros?.protein, !c.trainingMacros)}</td>
                  <td style={tdStyle}>{macroCell(c.trainingMacros?.fat, !c.trainingMacros)}</td>
                  <td style={tdStyle}>{macroCell(c.trainingMacros?.calories, !c.trainingMacros)}</td>
                  <td rowSpan={2} style={tdStyle}>
                    {c.weeklyCals ?? "—"}
                  </td>
                  <td rowSpan={2} style={tdStyle}>
                    {c.stepsLabel}
                  </td>
                  <td rowSpan={2} style={tdStyle}>
                    {c.cardioLabel}
                  </td>
                  <td rowSpan={2} style={{ ...tdStyle, minWidth: 180, textAlign: "left" }}>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={week.notes}
                      placeholder="Notes"
                      onChange={(e) => onNotesChange(week.weekStart, e.target.value)}
                      style={{
                        width: "100%",
                        minHeight: 48,
                        borderRadius: 8,
                        border: `1px solid ${colors.border}`,
                        background: colors.inputBg,
                        color: colors.text,
                        padding: 8,
                        fontSize: 12,
                        resize: "vertical",
                      }}
                    />
                    {c.mealCaptured ? (
                      <p className="roadmap-snapshot-hint" style={{ color: colors.muted, margin: "6px 0 0" }}>
                        Meals updated {c.mealCaptured}
                      </p>
                    ) : null}
                  </td>
                </tr>
                <tr>
                  <td style={tdStyle}>REST</td>
                  <td style={tdStyle}>
                    <input
                      type="number"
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
                      style={{
                        width: 56,
                        textAlign: "center",
                        borderRadius: 8,
                        border: `1px solid ${colors.border}`,
                        background: colors.inputBg,
                        color: colors.text,
                        padding: "4px 6px",
                      }}
                    />
                  </td>
                  <td style={tdStyle}>{macroCell(c.restMacros?.carbs, c.restEmpty)}</td>
                  <td style={tdStyle}>{macroCell(c.restMacros?.protein, c.restEmpty)}</td>
                  <td style={tdStyle}>{macroCell(c.restMacros?.fat, c.restEmpty)}</td>
                  <td style={tdStyle}>{macroCell(c.restMacros?.calories, c.restEmpty)}</td>
                </tr>
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: "scroll",
    width: "100%",
  },
});

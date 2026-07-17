import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { MACRO_COLORS, type MacroColorKey } from "../lib/macroColors";
import {
  formatCaloriesDisplay,
  formatGramMacroDisplay,
  roundMacrosForDisplay,
  type MacroTotals,
} from "../lib/mealMacros";
import { useColors } from "../theme/ThemeContext";

interface CalorieProgressSummaryProps {
  consumed: MacroTotals;
  target: MacroTotals | null;
  /** Tighter layout for the daily tracker header card. */
  compact?: boolean;
}

function progressRatio(consumed: number, target: number): number {
  if (target <= 0) return consumed > 0 ? 1 : 0;
  return Math.min(consumed / target, 1.5);
}

function remainingLabel(consumed: number, target: number): string {
  if (target <= 0) return "Set a nutrition plan to see your goal";
  const left = Math.round(target - consumed);
  if (left > 0) return `${formatCaloriesDisplay(left)} kcal remaining`;
  if (left === 0) return "Goal reached";
  return `${formatCaloriesDisplay(Math.abs(left))} kcal over goal`;
}

const MACRO_ROWS: { key: MacroColorKey; label: string }[] = [
  { key: "protein", label: "Protein" },
  { key: "carbs", label: "Carbs" },
  { key: "fat", label: "Fat" },
];

export function CalorieProgressSummary({ consumed, target, compact = false }: CalorieProgressSummaryProps) {
  const colors = useColors();
  const consumedDisplay = roundMacrosForDisplay(consumed);
  const targetDisplay = target ? roundMacrosForDisplay(target) : null;
  const calorieRatio = targetDisplay
    ? progressRatio(consumedDisplay.calories, targetDisplay.calories)
    : 0;
  const barFill = Math.min(calorieRatio, 1);

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <View style={styles.calorieHeader}>
        <View>
          <Text style={[styles.calorieValue, compact && styles.calorieValueCompact, { color: colors.text }]}>
            {formatCaloriesDisplay(consumedDisplay.calories)}
          </Text>
          <Text style={[styles.calorieUnit, compact && styles.calorieUnitCompact, { color: colors.muted }]}>
            kcal eaten
          </Text>
        </View>
        {targetDisplay ? (
          <View style={styles.goalBlock}>
            <Text style={[styles.goalValue, compact && styles.goalValueCompact, { color: colors.text }]}>
              {formatCaloriesDisplay(targetDisplay.calories)}
            </Text>
            <Text style={[styles.goalLabel, compact && styles.goalLabelCompact, { color: colors.muted }]}>
              goal
            </Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.track, compact && styles.trackCompact, { backgroundColor: colors.panel2 }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(barFill * 100)}%`,
              backgroundColor:
                calorieRatio > 1 ? "#ef4444" : MACRO_COLORS.calories,
            },
          ]}
        />
      </View>

      <Text style={[styles.remaining, compact && styles.remainingCompact, { color: colors.muted }]}>
        {targetDisplay
          ? remainingLabel(consumedDisplay.calories, targetDisplay.calories)
          : "Add meals in Nutrition Plans to set your daily goal"}
      </Text>

      {targetDisplay ? (
        <View style={[styles.macroRows, compact && styles.macroRowsCompact]}>
          {MACRO_ROWS.map(({ key, label }) => {
            const eaten = consumedDisplay[key];
            const goal = targetDisplay[key];
            const ratio = progressRatio(eaten, goal);
            return (
              <View key={key} style={styles.macroRow}>
                <View style={styles.macroLabels}>
                  <Text style={[styles.macroName, { color: colors.text }]}>{label}</Text>
                  <Text style={[styles.macroNums, { color: colors.muted }]}>
                    {formatGramMacroDisplay(eaten)}
                    {goal > 0 ? ` / ${formatGramMacroDisplay(goal)}` : ""}
                  </Text>
                </View>
                <View style={[styles.macroTrack, { backgroundColor: colors.panel2 }]}>
                  <View
                    style={[
                      styles.macroFill,
                      {
                        width: `${Math.round(Math.min(ratio, 1) * 100)}%`,
                        backgroundColor: MACRO_COLORS[key],
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  wrapCompact: { gap: 6 },
  calorieHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  calorieValue: {
    fontSize: 36,
    fontWeight: "800",
    lineHeight: 40,
  },
  calorieValueCompact: {
    fontSize: 26,
    lineHeight: 28,
  },
  calorieUnit: {
    fontSize: 14,
    marginTop: 2,
  },
  calorieUnitCompact: {
    fontSize: 12,
    marginTop: 0,
  },
  goalBlock: { alignItems: "flex-end" },
  goalValue: {
    fontSize: 22,
    fontWeight: "700",
  },
  goalValueCompact: {
    fontSize: 18,
    lineHeight: 20,
  },
  goalLabel: {
    fontSize: 13,
    marginTop: 2,
  },
  goalLabelCompact: {
    fontSize: 11,
    marginTop: 0,
  },
  track: {
    height: 12,
    borderRadius: 999,
    overflow: "hidden",
  },
  trackCompact: {
    height: 8,
  },
  fill: {
    height: "100%",
    borderRadius: 999,
  },
  remaining: {
    fontSize: 13,
    fontWeight: "500",
  },
  remainingCompact: {
    fontSize: 12,
  },
  macroRows: { gap: 8, marginTop: 4 },
  macroRowsCompact: { gap: 5, marginTop: 0 },
  macroRow: { gap: 4 },
  macroLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  macroName: {
    fontSize: 13,
    fontWeight: "600",
  },
  macroNums: {
    fontSize: 12,
  },
  macroTrack: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  macroFill: {
    height: "100%",
    borderRadius: 999,
  },
});

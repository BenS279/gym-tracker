import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  formatPlanChangesWeekUk,
  normalizePlanChangesApplyTo,
  resolvePlanChangesWeekStart,
  type PlanChangesApplyTo,
} from "../lib/planChangesWeek";
import { MutedText } from "./MutedText";
import { useColors } from "../theme/ThemeContext";

interface PlanChangesApplyToggleProps {
  roadmapStartDate: string;
  todayIso: string;
  value: unknown;
  onChange: (applyTo: PlanChangesApplyTo) => void;
  compact?: boolean;
}

export function PlanChangesApplyToggle({
  roadmapStartDate,
  todayIso,
  value,
  onChange,
  compact = false,
}: PlanChangesApplyToggleProps) {
  const colors = useColors();
  const applyTo = normalizePlanChangesApplyTo(value);
  const currentWeek = resolvePlanChangesWeekStart(roadmapStartDate, todayIso, "current_week");
  const nextWeek = resolvePlanChangesWeekStart(roadmapStartDate, todayIso, "next_week");

  const btn = (key: PlanChangesApplyTo, title: string, subtitle: string) => {
    const selected = applyTo === key;
    return (
      <Pressable
        onPress={() => onChange(key)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        style={({ pressed }) => [
          styles.option,
          {
            borderColor: selected ? colors.accent : colors.border,
            backgroundColor: selected ? colors.pillBg : colors.inputBg,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        <Text style={[styles.optionTitle, { color: selected ? colors.text : colors.muted }]}>
          {title}
        </Text>
        {!compact ? (
          <Text style={[styles.optionSub, { color: colors.muted }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      {!compact ? (
        <MutedText style={styles.lead}>
          Meals, cardio, steps, and workout plan updates apply to the roadmap week starting:
        </MutedText>
      ) : null}
      <View style={styles.row}>
        {btn("current_week", "This week", `From ${formatPlanChangesWeekUk(currentWeek)}`)}
        {btn("next_week", "Next week", `From ${formatPlanChangesWeekUk(nextWeek)}`)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  lead: { lineHeight: 18 },
  row: { flexDirection: "row", gap: 8 },
  option: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 4,
    minHeight: 44,
    justifyContent: "center",
  },
  optionTitle: { fontSize: 13, fontWeight: "800" },
  optionSub: { fontSize: 11, lineHeight: 15 },
});

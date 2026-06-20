import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MutedText } from "./MutedText";
import type { MealPlanDay } from "../lib/mealPlanDay";
import { useColors } from "../theme/ThemeContext";

interface MealPlanDayToggleProps {
  value: MealPlanDay;
  onChange: (day: MealPlanDay) => void;
  /** Tighter layout for pinned summary headers. */
  compact?: boolean;
  leadText?: string;
}

function Segment({
  label,
  selected,
  onPress,
  position,
  compact = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  position: "left" | "right";
  compact?: boolean;
}) {
  const colors = useColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}${selected ? ", selected" : ""}`}
      style={({ pressed }) => [
        styles.segment,
        compact ? styles.segmentCompact : null,
        position === "left" ? styles.segmentLeft : styles.segmentRight,
        {
          backgroundColor: selected ? colors.pillBg : "transparent",
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.segmentLabel,
          compact ? styles.segmentLabelCompact : null,
          {
            color: selected ? colors.text : colors.muted,
            fontWeight: selected ? "700" : "500",
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function MealPlanDayToggle({
  value,
  onChange,
  compact = false,
  leadText,
}: MealPlanDayToggleProps) {
  const colors = useColors();
  const lead =
    leadText ??
    (compact
      ? "Choose which day type you are eating."
      : "Choose which day type you are editing. Totals and saves apply only to that plan.");

  return (
    <View style={[styles.wrap, compact ? styles.wrapCompact : null]}>
      <MutedText style={[styles.lead, compact ? styles.leadCompact : null]}>{lead}</MutedText>
      <View
        style={[
          styles.segmented,
          compact ? styles.segmentedCompact : null,
          {
            backgroundColor: colors.inputBg,
            borderColor: colors.border,
          },
        ]}
        accessibilityLabel="Training or rest day meals"
      >
        <Segment
          label="Training day"
          selected={value === "training"}
          onPress={() => onChange("training")}
          position="left"
          compact={compact}
        />
        <View style={[styles.divider, compact ? styles.dividerCompact : null, { backgroundColor: colors.border }]} />
        <Segment
          label="Rest day"
          selected={value === "rest"}
          onPress={() => onChange("rest")}
          position="right"
          compact={compact}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  wrapCompact: { gap: 6 },
  lead: { lineHeight: 18 },
  leadCompact: { fontSize: 12, lineHeight: 16 },
  segmented: {
    flexDirection: "row",
    alignItems: "stretch",
    borderWidth: 1,
    borderRadius: 10,
    padding: 3,
  },
  segmentedCompact: {
    borderRadius: 8,
    padding: 2,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  segmentCompact: {
    minHeight: 34,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  segmentLeft: {},
  segmentRight: {},
  segmentLabel: { fontSize: 15 },
  segmentLabelCompact: { fontSize: 13 },
  divider: { width: 1, marginVertical: 6 },
  dividerCompact: { marginVertical: 4 },
});

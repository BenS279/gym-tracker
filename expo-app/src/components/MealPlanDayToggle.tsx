import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MutedText } from "./MutedText";
import type { MealPlanDay } from "../lib/mealPlanDay";
import { useColors } from "../theme/ThemeContext";

interface MealPlanDayToggleProps {
  value: MealPlanDay;
  onChange: (day: MealPlanDay) => void;
}

function Segment({
  label,
  selected,
  onPress,
  position,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  position: "left" | "right";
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

export function MealPlanDayToggle({ value, onChange }: MealPlanDayToggleProps) {
  const colors = useColors();

  return (
    <View style={styles.wrap}>
      <MutedText style={styles.lead}>
        Choose which day type you are editing. Totals and saves apply only to that plan.
      </MutedText>
      <View
        style={[
          styles.segmented,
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
        />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Segment
          label="Rest day"
          selected={value === "rest"}
          onPress={() => onChange("rest")}
          position="right"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  lead: { lineHeight: 18 },
  segmented: {
    flexDirection: "row",
    alignItems: "stretch",
    borderWidth: 1,
    borderRadius: 10,
    padding: 3,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  segmentLeft: {},
  segmentRight: {},
  segmentLabel: { fontSize: 15 },
  divider: { width: 1, marginVertical: 6 },
});

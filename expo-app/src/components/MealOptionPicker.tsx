import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Meal } from "../lib/mealMacros";
import { hasAlternative, resolveActiveOption, type MealOptionKey } from "../lib/mealVariants";
import { useColors } from "../theme/ThemeContext";

interface MealOptionPickerProps {
  meal: Meal;
  onSelectOption: (option: MealOptionKey) => void;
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

export function MealOptionPicker({ meal, onSelectOption }: MealOptionPickerProps) {
  const colors = useColors();
  const active = resolveActiveOption(meal);
  const primaryLabel = meal.name;
  const altLabel = meal.alternative?.name ?? "Alternative";

  if (!hasAlternative(meal)) {
    return (
      <View style={styles.titleWrap}>
        <Text style={[styles.soloTitle, { color: colors.text }]} numberOfLines={2}>
          {primaryLabel}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.segmented,
        {
          backgroundColor: colors.inputBg,
          borderColor: colors.border,
        },
      ]}
      accessibilityLabel="Meal option"
    >
      <Segment
        label={primaryLabel}
        selected={active === "primary"}
        onPress={() => onSelectOption("primary")}
        position="left"
      />
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <Segment
        label={altLabel}
        selected={active === "alternative"}
        onPress={() => onSelectOption("alternative")}
        position="right"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  soloTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  segmented: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "stretch",
    borderWidth: 1,
    borderRadius: 10,
    padding: 3,
    gap: 0,
  },
  segment: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 7,
  },
  segmentLeft: {},
  segmentRight: {},
  segmentLabel: {
    fontSize: 14,
    lineHeight: 18,
    textAlign: "center",
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
    marginVertical: 6,
  },
});

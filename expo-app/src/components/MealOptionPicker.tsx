import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Meal } from "../lib/mealMacros";
import {
  hasAlternative,
  mealOptionChoices,
  resolveActiveOption,
  type MealOptionKey,
} from "../lib/mealVariants";
import { useColors } from "../theme/ThemeContext";

interface MealOptionPickerProps {
  meal: Meal;
  onSelectOption: (option: MealOptionKey) => void;
}

function Segment({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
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

  if (!hasAlternative(meal)) {
    return (
      <View style={styles.titleWrap}>
        <Text style={[styles.soloTitle, { color: colors.text }]} numberOfLines={2}>
          {primaryLabel}
        </Text>
      </View>
    );
  }

  const choices = mealOptionChoices(meal);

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
      {choices.map((choice, index) => (
        <React.Fragment key={choice.key === "primary" ? "primary" : `alt-${choice.key}`}>
          {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
          <Segment
            label={choice.label}
            selected={active === choice.key}
            onPress={() => onSelectOption(choice.key)}
          />
        </React.Fragment>
      ))}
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
    flexWrap: "wrap",
    alignItems: "stretch",
    borderWidth: 1,
    borderRadius: 10,
    padding: 3,
    gap: 0,
  },
  segment: {
    flex: 1,
    minWidth: 72,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 7,
  },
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

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { MACRO_COLORS, MACRO_ON_COLOR, type MacroColorKey } from "../lib/macroColors";
import { useColors } from "../theme/ThemeContext";

export interface MacroSummaryItem {
  key: MacroColorKey;
  label: string;
  shortLabel: string;
  value: string;
}

interface MacroSummaryGridProps {
  items: MacroSummaryItem[];
  /** Bold 2×2 blocks for daily totals; compact strip for each meal. */
  variant?: "daily" | "meal";
  /** Shorter daily blocks for pinned headers. */
  compact?: boolean;
}

export function MacroSummaryGrid({
  items,
  variant = "meal",
  compact = false,
}: MacroSummaryGridProps) {
  const colors = useColors();

  if (variant === "daily") {
    return (
      <View style={[styles.dailyGrid, styles.gridDaily, compact ? styles.gridDailyCompact : null]}>
        {items.map((item) => (
          <View
            key={item.key}
            style={[
              styles.dailyBox,
              compact ? styles.dailyBoxCompact : null,
              { backgroundColor: MACRO_COLORS[item.key] },
            ]}
          >
            <Text
              style={[styles.dailyLabel, compact ? styles.dailyLabelCompact : null, styles.label]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
            <Text
              style={[styles.dailyValue, compact ? styles.dailyValueCompact : null, styles.value]}
              numberOfLines={1}
            >
              {item.value}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.mealStrip}>
      {items.map((item) => (
        <View
          key={item.key}
          style={[
            styles.mealChip,
            {
              backgroundColor: colors.panel2,
              borderColor: colors.border,
              borderLeftColor: MACRO_COLORS[item.key],
            },
          ]}
        >
          <Text style={[styles.mealChipLabel, { color: colors.muted }]} numberOfLines={1}>
            {item.shortLabel}
          </Text>
          <Text
            style={[styles.mealChipValue, { color: colors.text }]}
            numberOfLines={1}
          >
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dailyGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  gridDaily: {
    marginBottom: 4,
  },
  gridDailyCompact: {
    gap: 8,
    marginBottom: 0,
  },
  dailyBox: {
    flexGrow: 1,
    flexBasis: "47%",
    minWidth: "47%",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
    minHeight: 80,
  },
  dailyBoxCompact: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    minHeight: 64,
    borderRadius: 10,
  },
  label: {
    color: MACRO_ON_COLOR,
    fontWeight: "600",
    textAlign: "center",
    opacity: 0.95,
  },
  dailyLabel: {
    fontSize: 13,
    marginBottom: 6,
  },
  dailyLabelCompact: {
    fontSize: 11,
    marginBottom: 4,
  },
  value: {
    color: MACRO_ON_COLOR,
    fontWeight: "800",
    textAlign: "center",
  },
  dailyValue: {
    fontSize: 26,
    lineHeight: 30,
  },
  dailyValueCompact: {
    fontSize: 22,
    lineHeight: 26,
  },
  mealStrip: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginVertical: 6,
  },
  mealChip: {
    flexGrow: 1,
    flexBasis: "22%",
    minWidth: 68,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 3,
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 1,
  },
  mealChipLabel: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  mealChipValue: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 16,
  },
});

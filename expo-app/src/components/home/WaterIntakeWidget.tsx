import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../theme/ThemeContext";
import { panelGradient } from "../../theme/legacyStyles";
import {
  DEFAULT_WATER_GOAL_LITERS,
  formatWaterLiters,
  getWaterLiters,
  setWaterLiters,
  WATER_STEP_LITERS,
} from "../../lib/waterIntakeStorage";
import { MutedText } from "../MutedText";

interface WaterIntakeWidgetProps {
  title?: string;
  subtitle?: string;
  goalLiters?: number;
  compact?: boolean;
  large?: boolean;
  sideBySide?: boolean;
}

export function WaterIntakeWidget({
  title = "Water Intake",
  subtitle = "Track water intake today (0–4.5L).",
  goalLiters = DEFAULT_WATER_GOAL_LITERS,
  compact = false,
  large = false,
  sideBySide = false,
}: WaterIntakeWidgetProps) {
  const { colors } = useTheme();
  const [liters, setLiters] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLiters(await getWaterLiters());
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  async function updateLiters(next: number) {
    const safe = Math.max(0, Math.min(goalLiters, next));
    setLiters(safe);
    await setWaterLiters(safe);
  }

  const progress = goalLiters > 0 ? Math.min(1, liters / goalLiters) : 0;
  const displayAmount = loading ? "—" : `${formatWaterLiters(liters)}L`;
  const displayGoal = `${formatWaterLiters(goalLiters)}L`;

  return (
    <View
      style={[
        styles.card,
        compact && !sideBySide ? styles.cardCompact : null,
        large && !sideBySide ? styles.cardLarge : null,
        sideBySide ? styles.cardSideBySide : null,
        panelGradient(colors.panel, colors.panel2),
        { borderColor: colors.border, shadowColor: colors.shadow },
      ]}
    >
      <View style={[styles.header, sideBySide ? styles.headerSideBySide : null]}>
        <View
          style={[
            styles.iconWrap,
            sideBySide ? styles.iconWrapSide : null,
            { backgroundColor: "rgba(59, 130, 246, 0.15)" },
          ]}
        >
          <Ionicons name="water-outline" size={sideBySide ? 18 : 22} color="#3b82f6" />
        </View>
        <View style={styles.copy}>
          <Text
            style={[
              styles.title,
              sideBySide ? styles.titleSide : null,
              { color: colors.text },
            ]}
            numberOfLines={sideBySide ? 2 : undefined}
          >
            {title}
          </Text>
          {subtitle && !sideBySide ? (
            <MutedText style={styles.subtitle}>{subtitle}</MutedText>
          ) : null}
        </View>
      </View>

      <View style={[styles.statsRow, sideBySide ? styles.statsRowSide : null]}>
        <Text
          style={[
            styles.count,
            compact || sideBySide ? styles.countCompact : null,
            sideBySide ? styles.countSide : null,
            large && !sideBySide ? styles.countLarge : null,
            { color: colors.text },
          ]}
        >
          {displayAmount}
          <Text style={[styles.countSuffix, sideBySide ? styles.countSuffixSide : null, { color: colors.muted }]}>
            {" "}/ {displayGoal}
          </Text>
        </Text>
        {!sideBySide ? <MutedText style={styles.statsLabel}>litres today</MutedText> : null}
      </View>

      <View style={[styles.track, sideBySide ? styles.trackSide : null, { backgroundColor: colors.border }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(progress * 100)}%`,
              backgroundColor: "#3b82f6",
            },
          ]}
        />
      </View>

      <View style={[styles.controls, sideBySide ? styles.controlsSide : null]}>
        <Pressable
          accessibilityLabel="Remove 0.5 litres"
          disabled={liters <= 0}
          onPress={() => void updateLiters(liters - WATER_STEP_LITERS)}
          style={({ pressed }) => [
            styles.controlBtn,
            sideBySide ? styles.controlBtnSide : null,
            { borderColor: colors.border, backgroundColor: colors.panel2, opacity: liters <= 0 ? 0.4 : 1 },
            pressed ? styles.controlPressed : null,
          ]}
        >
          <Ionicons name="remove" size={sideBySide ? 18 : 22} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityLabel="Add 0.5 litres"
          disabled={liters >= goalLiters}
          onPress={() => void updateLiters(liters + WATER_STEP_LITERS)}
          style={({ pressed }) => [
            styles.controlBtn,
            sideBySide ? styles.controlBtnSide : null,
            styles.controlBtnPrimary,
            { backgroundColor: colors.buttonBg, opacity: liters >= goalLiters ? 0.4 : 1 },
            pressed ? styles.controlPressed : null,
          ]}
        >
          <Ionicons name="add" size={sideBySide ? 20 : 24} color={colors.buttonText} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 2,
  },
  cardCompact: {
    padding: 12,
    gap: 10,
    borderRadius: 16,
  },
  cardLarge: {
    padding: 22,
    gap: 18,
  },
  cardSideBySide: {
    flex: 1,
    padding: 10,
    gap: 8,
    borderRadius: 16,
    minHeight: 168,
    justifyContent: "space-between",
  },
  headerSideBySide: {
    flexDirection: "column",
    gap: 8,
    alignItems: "center",
  },
  iconWrapSide: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  titleSide: {
    fontSize: 14,
    lineHeight: 18,
    textAlign: "center",
  },
  statsRowSide: {
    gap: 2,
    marginTop: -2,
  },
  countSide: {
    fontSize: 22,
  },
  countSuffixSide: {
    fontSize: 14,
  },
  trackSide: {
    height: 6,
  },
  controlsSide: {
    gap: 8,
    marginTop: "auto",
  },
  controlBtnSide: {
    width: 44,
    height: 44,
    borderRadius: 12,
    flex: 1,
    maxWidth: 56,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  statsRow: {
    alignItems: "center",
    gap: 4,
  },
  count: {
    fontSize: 34,
    fontWeight: "800",
    letterSpacing: -0.03,
  },
  countCompact: {
    fontSize: 26,
  },
  countLarge: {
    fontSize: 40,
  },
  countSuffix: {
    fontSize: 20,
    fontWeight: "600",
  },
  statsLabel: {
    fontSize: 13,
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 999,
  },
  controls: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
  controlBtn: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  controlBtnPrimary: {
    borderWidth: 0,
  },
  controlPressed: {
    transform: [{ translateY: 1 }],
  },
});

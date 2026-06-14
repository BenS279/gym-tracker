import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../theme/ThemeContext";
import { panelGradient } from "../../theme/legacyStyles";
import {
  DEFAULT_WATER_GOAL_GLASSES,
  getWaterGlasses,
  setWaterGlasses,
} from "../../lib/waterIntakeStorage";
import { MutedText } from "../MutedText";

interface WaterIntakeWidgetProps {
  title?: string;
  subtitle?: string;
  goalGlasses?: number;
  compact?: boolean;
  large?: boolean;
}

export function WaterIntakeWidget({
  title = "Water Intake",
  subtitle = "Track glasses of water today.",
  goalGlasses = DEFAULT_WATER_GOAL_GLASSES,
  compact = false,
  large = false,
}: WaterIntakeWidgetProps) {
  const { colors } = useTheme();
  const [glasses, setGlasses] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setGlasses(await getWaterGlasses());
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  async function updateCount(next: number) {
    const safe = Math.max(0, Math.min(99, next));
    setGlasses(safe);
    await setWaterGlasses(safe);
  }

  const progress = goalGlasses > 0 ? Math.min(1, glasses / goalGlasses) : 0;

  return (
    <View
      style={[
        styles.card,
        compact ? styles.cardCompact : null,
        large ? styles.cardLarge : null,
        panelGradient(colors.panel, colors.panel2),
        { borderColor: colors.border, shadowColor: colors.shadow },
      ]}
    >
      <View style={styles.header}>
        <View style={[styles.iconWrap, { backgroundColor: "rgba(59, 130, 246, 0.15)" }]}>
          <Ionicons name="water-outline" size={22} color="#3b82f6" />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {subtitle ? <MutedText style={styles.subtitle}>{subtitle}</MutedText> : null}
        </View>
      </View>

      <View style={styles.statsRow}>
        <Text style={[styles.count, compact ? styles.countCompact : null, large ? styles.countLarge : null, { color: colors.text }]}>
          {loading ? "—" : glasses}
          <Text style={[styles.countSuffix, { color: colors.muted }]}> / {goalGlasses}</Text>
        </Text>
        <MutedText style={styles.statsLabel}>glasses today</MutedText>
      </View>

      <View style={[styles.track, { backgroundColor: colors.border }]}>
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

      <View style={styles.controls}>
        <Pressable
          accessibilityLabel="Remove one glass"
          onPress={() => void updateCount(glasses - 1)}
          style={({ pressed }) => [
            styles.controlBtn,
            { borderColor: colors.border, backgroundColor: colors.panel2 },
            pressed ? styles.controlPressed : null,
          ]}
        >
          <Ionicons name="remove" size={22} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityLabel="Add one glass"
          onPress={() => void updateCount(glasses + 1)}
          style={({ pressed }) => [
            styles.controlBtn,
            styles.controlBtnPrimary,
            { backgroundColor: colors.buttonBg },
            pressed ? styles.controlPressed : null,
          ]}
        >
          <Ionicons name="add" size={24} color={colors.buttonText} />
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

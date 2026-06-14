import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { NAV_ICON_BACKGROUNDS, NAV_ICON_COLORS } from "../../theme/colors";
import { useTheme } from "../../theme/ThemeContext";
import { panelGradient } from "../../theme/legacyStyles";
import { MutedText } from "../MutedText";

interface WeeklyCheckInWidgetProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
  large?: boolean;
}

export function WeeklyCheckInWidget({
  title = "Weekly Check-in",
  subtitle = "Submit weekly photos and progress notes.",
  compact = false,
  large = false,
}: WeeklyCheckInWidgetProps) {
  const { colors } = useTheme();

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
        <View style={[styles.iconWrap, { backgroundColor: NAV_ICON_BACKGROUNDS.violet }]}>
          <Ionicons name="calendar-outline" size={22} color={NAV_ICON_COLORS.violet} />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {subtitle ? <MutedText style={styles.subtitle}>{subtitle}</MutedText> : null}
        </View>
      </View>
      <Pressable
        onPress={() => router.push("/weekly-check-in")}
        style={({ pressed }) => [
          styles.cta,
          { borderColor: colors.border, backgroundColor: colors.panel2 },
          pressed ? styles.ctaPressed : null,
        ]}
      >
        <Text style={[styles.ctaText, { color: colors.text }]}>Open weekly check-in</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.text} style={{ opacity: 0.9 }} />
      </Pressable>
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
  cta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  ctaPressed: {
    transform: [{ translateY: 1 }],
  },
  ctaText: {
    fontWeight: "700",
    fontSize: 15,
  },
});

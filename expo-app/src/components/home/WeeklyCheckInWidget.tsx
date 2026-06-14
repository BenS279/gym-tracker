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
  sideBySide?: boolean;
}

export function WeeklyCheckInWidget({
  title = "Weekly Check-in",
  subtitle = "Submit weekly photos and progress notes.",
  compact = false,
  large = false,
  sideBySide = false,
}: WeeklyCheckInWidgetProps) {
  const { colors } = useTheme();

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
            { backgroundColor: NAV_ICON_BACKGROUNDS.violet },
          ]}
        >
          <Ionicons
            name="calendar-outline"
            size={sideBySide ? 18 : 22}
            color={NAV_ICON_COLORS.violet}
          />
        </View>
        <View style={styles.copy}>
          <Text
            style={[styles.title, sideBySide ? styles.titleSide : null, { color: colors.text }]}
            numberOfLines={sideBySide ? 2 : undefined}
          >
            {title}
          </Text>
          {subtitle && !sideBySide ? (
            <MutedText style={styles.subtitle}>{subtitle}</MutedText>
          ) : null}
        </View>
      </View>
      <Pressable
        onPress={() => router.push("/weekly-check-in")}
        style={({ pressed }) => [
          styles.cta,
          sideBySide ? styles.ctaSideBySide : null,
          sideBySide ? styles.ctaPushBottom : null,
          { borderColor: colors.border, backgroundColor: colors.panel2 },
          pressed ? styles.ctaPressed : null,
        ]}
      >
        <Text
          style={[styles.ctaText, sideBySide ? styles.ctaTextSide : null, { color: colors.text }]}
          numberOfLines={1}
        >
          {sideBySide ? "Weekly check-in" : "Open weekly check-in"}
        </Text>
        {!sideBySide ? (
          <Ionicons name="chevron-forward" size={18} color={colors.text} style={{ opacity: 0.9 }} />
        ) : null}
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
  ctaSideBySide: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderRadius: 12,
  },
  ctaPushBottom: {
    marginTop: "auto",
  },
  ctaTextSide: {
    fontSize: 13,
    textAlign: "center",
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

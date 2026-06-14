import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../../theme/ThemeContext";
import { ringProgress, streakMessage } from "../../lib/homeStreak";
import { checkInCtaBackground, streakCardBackground } from "../../theme/legacyStyles";
import { MutedText } from "../MutedText";

const RING_RADIUS = 36;

interface DailyCheckInWidgetProps {
  title?: string;
  streak: number;
  checkedInToday: boolean;
  loading?: boolean;
  error?: boolean;
  weeklyButton?: {
    label: string;
  };
  compact?: boolean;
  large?: boolean;
}

const COMPACT_RING_RADIUS = 28;
const LARGE_RING_RADIUS = 42;

export function DailyCheckInWidget({
  title = "Daily Check-in",
  streak,
  checkedInToday,
  loading,
  error,
  weeklyButton,
  compact = false,
  large = false,
}: DailyCheckInWidgetProps) {
  const { colors, settings } = useTheme();
  const ringRadius = compact ? COMPACT_RING_RADIUS : large ? LARGE_RING_RADIUS : RING_RADIUS;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringSize = compact ? 68 : large ? 100 : 88;
  const ringCenter = ringSize / 2;
  const pct = ringProgress(streak);
  const offset = ringCirc * (1 - pct / 100);
  const heading = streak > 0 ? "Keep it up! 💪" : "Start your streak";
  const message = loading
    ? "Loading your streak…"
    : error
      ? "Could not load streak. Check your connection and try again."
      : streakMessage(streak, checkedInToday);

  return (
    <View
      style={[
        styles.card,
        compact ? styles.cardCompact : null,
        large ? styles.cardLarge : null,
        streakCardBackground({
          accent: colors.streakAccent,
          gradientStart: colors.gradientStart,
          mode: settings.mode,
        }),
        { shadowColor: colors.shadow },
      ]}
    >
      <Text
        style={[
          styles.widgetTitle,
          compact ? styles.widgetTitleCompact : null,
          { color: colors.text },
        ]}
      >
        {title}
      </Text>
      <View style={[styles.top, compact ? styles.topCompact : null]}>
        <View style={[styles.ringWrap, { width: ringSize, height: ringSize }]}>
          <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`} style={styles.ring}>
            <Circle
              cx={ringCenter}
              cy={ringCenter}
              r={ringRadius}
              stroke={colors.streakRingTrack}
              strokeWidth={compact ? 5 : 7}
              fill="none"
            />
            <Circle
              cx={ringCenter}
              cy={ringCenter}
              r={ringRadius}
              stroke={colors.streakAccent}
              strokeWidth={compact ? 5 : 7}
              fill="none"
              strokeDasharray={`${ringCirc} ${ringCirc}`}
              strokeDashoffset={offset}
              strokeLinecap="round"
              rotation={-90}
              origin={`${ringCenter}, ${ringCenter}`}
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Text
              style={[
                styles.count,
                compact ? styles.countCompact : null,
                large ? styles.countLarge : null,
                { color: colors.text },
              ]}
            >
              {streak}
            </Text>
            {!compact ? (
              <Text style={[styles.label, { color: colors.muted }]}>Day Streak</Text>
            ) : null}
          </View>
          {!compact ? <Text style={styles.flame}>🔥</Text> : null}
        </View>
        {!compact ? (
        <View style={styles.copy}>
          <Text style={[styles.heading, large ? styles.headingLarge : null, { color: colors.text }]}>
            {heading}
          </Text>
          <MutedText style={styles.message}>{message}</MutedText>
        </View>
        ) : (
        <View style={styles.copy}>
          <Text style={[styles.heading, styles.headingCompact, { color: colors.text }]}>{heading}</Text>
        </View>
        )}
      </View>
      <Pressable
        onPress={() => router.push("/check-in")}
        style={({ pressed }) => [
          styles.cta,
          compact ? styles.ctaCompact : null,
          checkInCtaBackground({
            buttonBg: colors.buttonBg,
            buttonBgActive: colors.buttonBgActive,
            buttonShadow: colors.buttonShadow,
            pressed,
          }),
          pressed ? styles.ctaPressed : null,
        ]}
      >
        <Ionicons name="checkbox-outline" size={20} color={colors.buttonText} />
        <Text style={[styles.ctaText, { color: colors.buttonText }]}>
          {checkedInToday ? "View today's check-in" : "Daily Check in"}
        </Text>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.buttonText}
          style={{ opacity: 0.9 }}
        />
      </Pressable>
      {weeklyButton ? (
        <Pressable
          onPress={() => router.push("/weekly-check-in")}
          style={({ pressed }) => [
            styles.cta,
            checkInCtaBackground({
              buttonBg: colors.buttonBg,
              buttonBgActive: colors.buttonBgActive,
              buttonShadow: colors.buttonShadow,
              pressed,
            }),
            pressed ? styles.ctaPressed : null,
          ]}
        >
          <Ionicons name="calendar-outline" size={20} color={colors.buttonText} />
          <Text style={[styles.ctaText, { color: colors.buttonText }]}>
            {weeklyButton.label}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.buttonText}
            style={{ opacity: 0.9 }}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 3,
    gap: 14,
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
  widgetTitleCompact: {
    fontSize: 11,
  },
  topCompact: {
    gap: 10,
  },
  countCompact: {
    fontSize: 20,
    lineHeight: 20,
  },
  countLarge: {
    fontSize: 30,
    lineHeight: 30,
  },
  headingCompact: {
    fontSize: 14,
    marginBottom: 0,
  },
  headingLarge: {
    fontSize: 19,
  },
  ctaCompact: {
    minHeight: 44,
    paddingVertical: 10,
  },
  widgetTitle: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.02,
    textTransform: "uppercase",
    opacity: 0.85,
  },
  top: {
    flexDirection: "row",
    gap: 16,
    alignItems: "center",
  },
  ringWrap: {
    width: 88,
    height: 88,
    position: "relative",
  },
  ring: {
    transform: [{ rotate: "-90deg" }],
  },
  ringCenter: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  count: {
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 26,
  },
  label: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "600",
  },
  flame: {
    position: "absolute",
    bottom: -2,
    left: "50%",
    marginLeft: -8,
    fontSize: 16,
    lineHeight: 16,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  heading: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 6,
  },
  message: {
    fontSize: 13,
    lineHeight: 19,
  },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    width: "100%",
    minHeight: 52,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  ctaPressed: {
    transform: [{ translateY: 1 }],
  },
  ctaText: {
    flex: 1,
    textAlign: "center",
    fontWeight: "700",
    fontSize: 15,
  },
});

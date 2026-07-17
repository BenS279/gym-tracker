import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../../theme/ThemeContext";
import { ringProgress, streakMessage } from "../../lib/homeStreak";
import { checkInCtaBackground, streakCardBackground } from "../../theme/legacyStyles";
import { CheckInButton, type CheckInButtonVariant } from "./CheckInButton";
import { MutedText } from "../MutedText";

const FULL_RING_RADIUS = 28;
const SIDE_RING_RADIUS = 22;
const LARGE_RING_RADIUS = 36;

interface DailyCheckInWidgetProps {
  title?: string;
  streak: number;
  checkedInToday: boolean;
  loading?: boolean;
  error?: boolean;
  weeklyButton?: {
    label: string;
    variant?: CheckInButtonVariant;
  };
  compact?: boolean;
  large?: boolean;
  /** Optimised layout when shown in a half-width home row beside another widget. */
  sideBySide?: boolean;
}

export function DailyCheckInWidget({
  streak,
  checkedInToday,
  loading,
  error,
  weeklyButton,
  compact = false,
  large = false,
  sideBySide = false,
}: DailyCheckInWidgetProps) {
  const { colors, settings } = useTheme();
  const ringRadius = sideBySide
    ? SIDE_RING_RADIUS
    : large
      ? LARGE_RING_RADIUS
      : FULL_RING_RADIUS;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringSize = sideBySide ? 56 : large ? 88 : 72;
  const ringCenter = ringSize / 2;
  const pct = ringProgress(streak);
  const offset = ringCirc * (1 - pct / 100);
  const heading = streak > 0 ? "Keep it up! 💪" : "Start your streak";
  const message = loading
    ? "Loading your streak…"
    : error
      ? "Could not load streak. Check your connection and try again."
      : streakMessage(streak, checkedInToday);
  const ctaLabel = sideBySide
    ? checkedInToday
      ? "View today"
      : "Check in"
    : checkedInToday
      ? "View today's check-in"
      : "Daily Check in";

  return (
    <View
      style={[
        styles.card,
        sideBySide ? styles.cardSideBySide : styles.cardFull,
        large && !sideBySide ? styles.cardLarge : null,
        streakCardBackground({
          accent: colors.streakAccent,
          gradientStart: colors.gradientStart,
          mode: settings.mode,
        }),
        { shadowColor: colors.shadow },
      ]}
    >
      {sideBySide ? (
        <View style={styles.topSideBySide}>
          <View style={[styles.ringWrap, { width: ringSize, height: ringSize }]}>
            <Svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              style={styles.ring}
            >
              <Circle
                cx={ringCenter}
                cy={ringCenter}
                r={ringRadius}
                stroke={colors.streakRingTrack}
                strokeWidth={5}
                fill="none"
              />
              <Circle
                cx={ringCenter}
                cy={ringCenter}
                r={ringRadius}
                stroke={colors.streakAccent}
                strokeWidth={5}
                fill="none"
                strokeDasharray={`${ringCirc} ${ringCirc}`}
                strokeDashoffset={offset}
                strokeLinecap="round"
                rotation={-90}
                origin={`${ringCenter}, ${ringCenter}`}
              />
            </Svg>
            <View style={styles.ringCenter}>
              <Text style={[styles.countSide, { color: colors.text }]}>{streak}</Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.topFull}>
          <View style={[styles.ringWrap, { width: ringSize, height: ringSize }]}>
            <Svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              style={styles.ring}
            >
              <Circle
                cx={ringCenter}
                cy={ringCenter}
                r={ringRadius}
                stroke={colors.streakRingTrack}
                strokeWidth={5}
                fill="none"
              />
              <Circle
                cx={ringCenter}
                cy={ringCenter}
                r={ringRadius}
                stroke={colors.streakAccent}
                strokeWidth={5}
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
                  large ? styles.countLarge : null,
                  { color: colors.text },
                ]}
              >
                {streak}
              </Text>
              <Text style={[styles.label, { color: colors.muted }]}>Day Streak</Text>
            </View>
            <Text style={styles.flame}>🔥</Text>
          </View>
          <View style={styles.copyFull}>
            <Text
              style={[
                styles.heading,
                large ? styles.headingLarge : null,
                { color: colors.text },
              ]}
            >
              {heading}
            </Text>
            <MutedText style={styles.message} numberOfLines={2}>
              {message}
            </MutedText>
          </View>
        </View>
      )}

      <Pressable
        onPress={() => router.push("/check-in")}
        style={({ pressed }) => [
          styles.cta,
          sideBySide ? styles.ctaSideBySide : compact ? styles.ctaCompact : null,
          sideBySide ? styles.ctaPushBottom : null,
          checkInCtaBackground({
            buttonBg: colors.buttonBg,
            buttonBgActive: colors.buttonBgActive,
            buttonShadow: colors.buttonShadow,
            pressed,
          }),
          pressed ? styles.ctaPressed : null,
        ]}
      >
        <Ionicons name="checkbox-outline" size={sideBySide ? 18 : 20} color={colors.buttonText} />
        <Text
          style={[
            styles.ctaText,
            sideBySide ? styles.ctaTextSide : null,
            { color: colors.buttonText },
          ]}
          numberOfLines={1}
        >
          {ctaLabel}
        </Text>
        {!sideBySide ? (
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.buttonText}
            style={{ opacity: 0.9 }}
          />
        ) : null}
      </Pressable>

      {weeklyButton && !sideBySide ? (
        <CheckInButton
          href="/weekly-check-in"
          icon="calendar-outline"
          label={weeklyButton.label}
          variant={weeklyButton.variant ?? "minimal"}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 3,
  },
  cardFull: {
    padding: 14,
    gap: 12,
  },
  cardLarge: {
    padding: 18,
    gap: 14,
  },
  cardSideBySide: {
    flex: 1,
    padding: 10,
    gap: 8,
    minHeight: 168,
  },
  topFull: {
    alignItems: "center",
    gap: 10,
  },
  topSideBySide: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  ringWrap: {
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
    fontSize: 22,
    fontWeight: "800",
    lineHeight: 22,
  },
  countLarge: {
    fontSize: 28,
    lineHeight: 28,
  },
  countSide: {
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 18,
  },
  label: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: "600",
  },
  flame: {
    position: "absolute",
    bottom: -4,
    left: "50%",
    marginLeft: -8,
    fontSize: 15,
    lineHeight: 15,
  },
  copyFull: {
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    width: "100%",
  },
  heading: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  headingLarge: {
    fontSize: 18,
  },
  message: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    width: "100%",
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  ctaCompact: {
    minHeight: 44,
    paddingVertical: 8,
  },
  ctaSideBySide: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 6,
    borderRadius: 12,
    marginTop: "auto",
  },
  ctaPushBottom: {
    marginTop: "auto",
  },
  ctaTextSide: {
    fontSize: 13,
    flex: 0,
    textAlign: "left",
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

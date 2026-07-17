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

const RING_RADIUS = 36;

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

const COMPACT_RING_RADIUS = 28;
const SIDE_RING_RADIUS = 22;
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
  sideBySide = false,
}: DailyCheckInWidgetProps) {
  const { colors, settings } = useTheme();
  const tight = sideBySide || compact;
  const ringRadius = sideBySide
    ? SIDE_RING_RADIUS
    : compact
      ? COMPACT_RING_RADIUS
      : large
        ? LARGE_RING_RADIUS
        : RING_RADIUS;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringSize = sideBySide ? 56 : compact ? 68 : large ? 100 : 88;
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
        compact && !sideBySide ? styles.cardCompact : null,
        large && !sideBySide ? styles.cardLarge : null,
        sideBySide ? styles.cardSideBySide : null,
        streakCardBackground({
          accent: colors.streakAccent,
          gradientStart: colors.gradientStart,
          mode: settings.mode,
        }),
        { shadowColor: colors.shadow },
      ]}
    >
      {!sideBySide && compact ? (
        <View style={styles.topCompactCentered}>
          <View style={[styles.ringWrap, { width: ringSize, height: ringSize }]}>
            <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`} style={styles.ring}>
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
              <Text style={[styles.count, styles.countCompact, { color: colors.text }]}>{streak}</Text>
              <Text style={[styles.label, styles.labelCompact, { color: colors.muted }]}>Day Streak</Text>
            </View>
            <Text style={styles.flameCompact}>🔥</Text>
          </View>
          <View style={styles.copyCompactCentered}>
            <Text style={[styles.heading, styles.headingCompact, { color: colors.text }]}>{heading}</Text>
            {!loading && !error ? (
              <MutedText style={styles.messageCompact} numberOfLines={2}>
                {message}
              </MutedText>
            ) : (
              <MutedText style={styles.messageCompact}>{message}</MutedText>
            )}
          </View>
        </View>
      ) : (
      <>
      {!sideBySide && !compact ? (
        <Text
          style={[
            styles.widgetTitle,
            { color: colors.text },
          ]}
        >
          {title}
        </Text>
      ) : sideBySide ? (
        <Text style={[styles.widgetTitle, styles.widgetTitleSide, { color: colors.text }]}>
          {title}
        </Text>
      ) : null}
      <View
        style={[
          styles.top,
          sideBySide ? styles.topSideBySide : null,
        ]}
      >
        <View style={[styles.ringWrap, { width: ringSize, height: ringSize }]}>
          <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`} style={styles.ring}>
            <Circle
              cx={ringCenter}
              cy={ringCenter}
              r={ringRadius}
              stroke={colors.streakRingTrack}
              strokeWidth={tight ? 5 : 7}
              fill="none"
            />
            <Circle
              cx={ringCenter}
              cy={ringCenter}
              r={ringRadius}
              stroke={colors.streakAccent}
              strokeWidth={tight ? 5 : 7}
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
                sideBySide ? styles.countSide : null,
                large && !sideBySide ? styles.countLarge : null,
                { color: colors.text },
              ]}
            >
              {streak}
            </Text>
            {!tight ? (
              <Text style={[styles.label, { color: colors.muted }]}>Day Streak</Text>
            ) : null}
          </View>
          {!tight ? <Text style={styles.flame}>🔥</Text> : null}
        </View>
        {!sideBySide ? (
        <View style={styles.copy}>
          <Text style={[styles.heading, large ? styles.headingLarge : null, { color: colors.text }]}>
            {heading}
          </Text>
          <MutedText style={styles.message}>{message}</MutedText>
        </View>
        ) : null}
      </View>
      </>
      )}
      <Pressable
        onPress={() => router.push("/check-in")}
        style={({ pressed }) => [
          styles.cta,
          tight ? styles.ctaCompact : null,
          sideBySide ? styles.ctaSideBySide : null,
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
    padding: 14,
    gap: 12,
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
  },
  widgetTitleSide: {
    fontSize: 10,
    textAlign: "center",
    alignSelf: "center",
  },
  topSideBySide: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    gap: 4,
  },
  countSide: {
    fontSize: 18,
    lineHeight: 18,
  },
  ctaSideBySide: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 6,
    borderRadius: 12,
  },
  ctaPushBottom: {
    marginTop: "auto",
  },
  ctaTextSide: {
    fontSize: 13,
    flex: 0,
    textAlign: "left",
  },
  widgetTitleCompact: {
    fontSize: 11,
  },
  topCompactCentered: {
    alignItems: "center",
    gap: 10,
  },
  copyCompactCentered: {
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 4,
  },
  messageCompact: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
  labelCompact: {
    fontSize: 10,
    marginTop: 1,
  },
  flameCompact: {
    position: "absolute",
    bottom: -4,
    left: "50%",
    marginLeft: -8,
    fontSize: 15,
    lineHeight: 15,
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

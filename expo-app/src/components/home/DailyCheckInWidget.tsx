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
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

interface DailyCheckInWidgetProps {
  title?: string;
  streak: number;
  checkedInToday: boolean;
  loading?: boolean;
  error?: boolean;
  weeklyButton?: {
    label: string;
  };
}

export function DailyCheckInWidget({
  title = "Daily Check-in",
  streak,
  checkedInToday,
  loading,
  error,
  weeklyButton,
}: DailyCheckInWidgetProps) {
  const { colors, settings } = useTheme();
  const pct = ringProgress(streak);
  const offset = RING_CIRC * (1 - pct / 100);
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
        streakCardBackground({
          accent: colors.streakAccent,
          gradientStart: colors.gradientStart,
          mode: settings.mode,
        }),
        { shadowColor: colors.shadow },
      ]}
    >
      <Text style={[styles.widgetTitle, { color: colors.text }]}>{title}</Text>
      <View style={styles.top}>
        <View style={styles.ringWrap}>
          <Svg width={88} height={88} viewBox="0 0 88 88" style={styles.ring}>
            <Circle
              cx={44}
              cy={44}
              r={RING_RADIUS}
              stroke={colors.streakRingTrack}
              strokeWidth={7}
              fill="none"
            />
            <Circle
              cx={44}
              cy={44}
              r={RING_RADIUS}
              stroke={colors.streakAccent}
              strokeWidth={7}
              fill="none"
              strokeDasharray={`${RING_CIRC} ${RING_CIRC}`}
              strokeDashoffset={offset}
              strokeLinecap="round"
              rotation={-90}
              origin="44, 44"
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={[styles.count, { color: colors.text }]}>{streak}</Text>
            <Text style={[styles.label, { color: colors.muted }]}>Day Streak</Text>
          </View>
          <Text style={styles.flame}>🔥</Text>
        </View>
        <View style={styles.copy}>
          <Text style={[styles.heading, { color: colors.text }]}>{heading}</Text>
          <MutedText style={styles.message}>{message}</MutedText>
        </View>
      </View>
      <Pressable
        onPress={() => router.push("/check-in")}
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

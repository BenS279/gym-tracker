import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../theme/ThemeContext";
import { checkInCtaBackground } from "../../theme/legacyStyles";

export type CheckInButtonVariant = "primary" | "minimal";

interface CheckInButtonProps {
  href: Href;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  compact?: boolean;
  variant?: CheckInButtonVariant;
  /** Icon centred above label — used for half-width widget buttons on home. */
  stacked?: boolean;
}

export function CheckInButton({
  href,
  icon,
  label,
  compact = false,
  variant = "primary",
  stacked = false,
}: CheckInButtonProps) {
  const { colors } = useTheme();
  const minimal = variant === "minimal";
  const iconColor = minimal ? colors.text : colors.buttonText;
  const textColor = minimal ? colors.text : colors.buttonText;

  return (
    <Pressable
      onPress={() => router.push(href)}
      style={({ pressed }) => [
        styles.cta,
        compact ? styles.ctaCompact : null,
        stacked ? styles.ctaStacked : null,
        minimal ? styles.ctaMinimal : null,
        minimal
          ? {
              backgroundColor: colors.panel,
              borderColor: colors.border,
            }
          : checkInCtaBackground({
              buttonBg: colors.buttonBg,
              buttonBgActive: colors.buttonBgActive,
              buttonShadow: colors.buttonShadow,
              pressed,
            }),
        pressed ? styles.ctaPressed : null,
        minimal && pressed ? styles.ctaMinimalPressed : null,
      ]}
    >
      <Ionicons
        name={icon}
        size={stacked ? 22 : compact ? 18 : 20}
        color={iconColor}
      />
      <Text
        style={[
          styles.ctaText,
          compact && !stacked ? styles.ctaTextCompact : null,
          stacked ? styles.ctaTextStacked : null,
          { color: textColor },
        ]}
        numberOfLines={stacked ? 3 : 2}
      >
        {label}
      </Text>
      {!stacked ? (
        <Ionicons
          name="chevron-forward"
          size={compact ? 16 : 18}
          color={textColor}
          style={{ opacity: 0.9 }}
        />
      ) : null}
    </Pressable>
  );
}

interface CheckInButtonStackProps {
  dailyLabel: string;
  weeklyLabel?: string;
  weeklyVariant?: CheckInButtonVariant;
  compact?: boolean;
  stacked?: boolean;
}

export function CheckInButtonStack({
  dailyLabel,
  weeklyLabel,
  weeklyVariant = "primary",
  compact = false,
  stacked = false,
}: CheckInButtonStackProps) {
  return (
    <View style={[styles.stack, compact ? styles.stackCompact : null, styles.stackFill]}>
      <CheckInButton
        href="/check-in"
        icon="checkbox-outline"
        label={dailyLabel}
        compact={compact}
        stacked={stacked}
      />
      {weeklyLabel ? (
        <CheckInButton
          href="/weekly-check-in"
          icon="calendar-outline"
          label={weeklyLabel}
          compact={compact}
          variant={weeklyVariant}
          stacked={stacked}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 10,
    width: "100%",
  },
  stackFill: {
    flex: 1,
    justifyContent: "center",
  },
  stackCompact: {
    gap: 6,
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
  ctaMinimal: {
    borderWidth: 1,
    shadowOpacity: 0,
    elevation: 0,
  },
  ctaMinimalPressed: {
    opacity: 0.88,
  },
  ctaCompact: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 8,
    borderRadius: 12,
  },
  ctaStacked: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 88,
    paddingVertical: 14,
    paddingHorizontal: 10,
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
  ctaTextCompact: {
    fontSize: 13,
  },
  ctaTextStacked: {
    flex: 0,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 17,
  },
});

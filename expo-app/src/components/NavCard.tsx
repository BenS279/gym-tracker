import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { NAV_ICON_BACKGROUNDS, NAV_ICON_COLORS, NavIconColor } from "../theme/colors";
import { useColors } from "../theme/ThemeContext";
import { panelGradient } from "../theme/legacyStyles";

interface NavCardProps {
  href: Href;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: NavIconColor;
  compact?: boolean;
  large?: boolean;
  halfWidth?: boolean;
}

export function NavCard({
  href,
  title,
  description,
  icon,
  iconColor = "violet",
  compact = false,
  large = false,
  halfWidth = false,
}: NavCardProps) {
  const colors = useColors();
  const tint = NAV_ICON_COLORS[iconColor];
  const iconBg = NAV_ICON_BACKGROUNDS[iconColor];

  if (halfWidth) {
    return (
      <Pressable
        onPress={() => router.push(href)}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={({ pressed }) => [
          styles.cardHalf,
          panelGradient(colors.panel, colors.panel2),
          {
            borderColor: colors.border,
            shadowColor: colors.shadow,
            opacity: pressed ? 0.95 : 1,
            transform: pressed ? [{ translateY: 1 }] : undefined,
          },
        ]}
      >
        <View style={[styles.halfIconWrap, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={24} color={tint} />
        </View>
        <Text style={[styles.halfTitle, { color: colors.text }]} numberOfLines={2}>
          {title}
        </Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      style={({ pressed }) => [
        styles.card,
        compact ? styles.cardCompact : null,
        large ? styles.cardLarge : null,
        panelGradient(colors.panel, colors.panel2),
        {
          borderColor: colors.border,
          shadowColor: colors.shadow,
          opacity: pressed ? 0.95 : 1,
          transform: pressed ? [{ translateY: 1 }] : undefined,
        },
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          compact ? styles.iconWrapCompact : null,
          large ? styles.iconWrapLarge : null,
          { backgroundColor: iconBg },
        ]}
      >
        <Ionicons
          name={icon}
          size={compact ? 20 : large ? 28 : 24}
          color={tint}
        />
      </View>
      <View style={styles.body}>
        <Text
          style={[
            styles.title,
            compact ? styles.titleCompact : null,
            large ? styles.titleLarge : null,
            { color: colors.text },
          ]}
          numberOfLines={compact ? 1 : undefined}
        >
          {title}
        </Text>
        {description ? (
          <Text style={[styles.desc, { color: colors.muted }]} numberOfLines={undefined}>
            {description}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={compact ? 18 : 20} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 76,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    paddingHorizontal: 16,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 2,
  },
  cardCompact: {
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 10,
  },
  cardLarge: {
    minHeight: 92,
    paddingVertical: 16,
    paddingHorizontal: 18,
    gap: 16,
  },
  cardHalf: {
    flex: 1,
    minWidth: 0,
    minHeight: 112,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 2,
  },
  halfIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  halfTitle: {
    width: "100%",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 17,
    textAlign: "center",
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapCompact: {
    width: 36,
    height: 36,
    borderRadius: 11,
  },
  iconWrapLarge: {
    width: 56,
    height: 56,
    borderRadius: 16,
  },
  body: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.02,
  },
  titleCompact: {
    fontSize: 14,
  },
  titleLarge: {
    fontSize: 18,
  },
  desc: {
    fontSize: 13,
    lineHeight: 18,
  },
});

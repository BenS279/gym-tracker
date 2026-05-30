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
}

export function NavCard({
  href,
  title,
  description,
  icon,
  iconColor = "violet",
}: NavCardProps) {
  const colors = useColors();
  const tint = NAV_ICON_COLORS[iconColor];
  const iconBg = NAV_ICON_BACKGROUNDS[iconColor];

  return (
    <Pressable
      onPress={() => router.push(href)}
      style={({ pressed }) => [
        styles.card,
        panelGradient(colors.panel, colors.panel2),
        {
          borderColor: colors.border,
          shadowColor: colors.shadow,
          opacity: pressed ? 0.95 : 1,
          transform: pressed ? [{ translateY: 1 }] : undefined,
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={24} color={tint} />
      </View>
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.desc, { color: colors.muted }]}>{description}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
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
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.02,
  },
  desc: {
    fontSize: 13,
    lineHeight: 18,
  },
});

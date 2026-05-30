import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "../../theme/ThemeContext";
import { MutedText } from "../MutedText";

interface ProfilePlaceholderRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  onPress?: () => void;
  href?: Href;
  comingSoon?: boolean;
}

export function ProfilePlaceholderRow({
  icon,
  title,
  description,
  onPress,
  href,
  comingSoon,
}: ProfilePlaceholderRowProps) {
  const colors = useColors();
  const isLink = Boolean(onPress || href);
  const showSoon = comingSoon ?? !isLink;

  const handlePress = () => {
    if (onPress) {
      onPress();
      return;
    }
    if (href) router.push(href);
  };

  return (
    <Pressable
      onPress={isLink ? handlePress : undefined}
      disabled={!isLink}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border, opacity: pressed && isLink ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: colors.pillBg }]}>
        <Ionicons name={icon} size={18} color={colors.muted} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        <MutedText style={styles.desc}>{description}</MutedText>
      </View>
      {showSoon ? (
        <View style={[styles.badge, { backgroundColor: colors.pillBg, borderColor: colors.border }]}>
          <Text style={[styles.badgeText, { color: colors.muted }]}>Soon</Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: "600",
  },
  desc: {
    fontSize: 12,
    lineHeight: 17,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
});

import React from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "../../theme/ThemeContext";

interface ProfileStatTileProps {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
}

export function ProfileStatTile({ label, value, icon, style }: ProfileStatTileProps) {
  const colors = useColors();

  return (
    <View
      style={[
        styles.tile,
        { backgroundColor: colors.pillBg, borderColor: colors.border },
        style,
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: `${colors.accent}18` }]}>
        <Ionicons name={icon} size={18} color={colors.accent} />
      </View>
      <Text style={[styles.value, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.label, { color: colors.muted }]} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: "46%",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  value: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
  },
});

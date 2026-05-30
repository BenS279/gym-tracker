import React from "react";
import { Pressable, StyleSheet, Text, ViewStyle } from "react-native";
import { router, Href } from "expo-router";
import { useColors } from "../theme/ThemeContext";
import { panelGradient } from "../theme/legacyStyles";

interface NavButtonProps {
  title: string;
  href?: Href;
  onPress?: () => void;
  style?: ViewStyle;
}

export function NavButton({ title, href, onPress, style }: NavButtonProps) {
  const colors = useColors();

  return (
    <Pressable
      onPress={onPress ?? (href ? () => router.push(href) : undefined)}
      style={({ pressed }) => [
        styles.button,
        panelGradient(colors.panel, colors.panel2),
        {
          borderColor: colors.border,
          shadowColor: colors.shadow,
          opacity: pressed ? 0.92 : 1,
        },
        style,
      ]}
    >
      <Text style={[styles.text, { color: colors.text }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 25,
    elevation: 3,
  },
  text: {
    fontSize: 16,
    fontWeight: "650",
    letterSpacing: 0.2,
  },
});

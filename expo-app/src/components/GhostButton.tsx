import React from "react";
import { Pressable, StyleSheet, Text, TextStyle, ViewStyle } from "react-native";
import { useColors } from "../theme/ThemeContext";

interface GhostButtonProps {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  active?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export function GhostButton({
  title,
  onPress,
  disabled,
  active,
  style,
  textStyle,
}: GhostButtonProps) {
  const colors = useColors();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: active
            ? pressed
              ? colors.buttonBgActive
              : colors.buttonBg
            : colors.ghostBg,
          borderColor: active ? colors.buttonBg : colors.border,
          opacity: disabled ? 0.5 : active ? 1 : pressed ? 0.85 : 0.75,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: active ? colors.buttonText : colors.text },
          textStyle,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  text: {
    fontSize: 15,
    fontWeight: "500",
  },
});

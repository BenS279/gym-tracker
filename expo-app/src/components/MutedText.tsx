import React from "react";
import { StyleSheet, Text, TextStyle } from "react-native";
import { useColors } from "../theme/ThemeContext";

interface MutedTextProps {
  children: React.ReactNode;
  error?: boolean;
  style?: TextStyle;
}

export function MutedText({ children, error, style }: MutedTextProps) {
  const colors = useColors();
  return (
    <Text
      style={[styles.text, { color: error ? colors.error : colors.muted }, style]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontSize: 14,
    lineHeight: 20,
  },
});

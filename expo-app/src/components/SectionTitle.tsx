import React from "react";
import { StyleSheet, Text, TextStyle } from "react-native";
import { useColors } from "../theme/ThemeContext";

interface SectionTitleProps {
  children: React.ReactNode;
  style?: TextStyle;
}

export function SectionTitle({ children, style }: SectionTitleProps) {
  const colors = useColors();
  return (
    <Text style={[styles.title, { color: colors.text }, style]}>{children}</Text>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 8,
  },
});

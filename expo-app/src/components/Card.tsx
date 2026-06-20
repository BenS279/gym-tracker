import React from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import { useColors } from "../theme/ThemeContext";
import { panelGradient } from "../theme/legacyStyles";

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export function Card({ children, style }: CardProps) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.card,
        panelGradient(colors.panel, colors.panel2),
        {
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 25,
    elevation: 3,
  },
});

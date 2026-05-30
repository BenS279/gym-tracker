import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "../../theme/ThemeContext";

interface ProfileMetricRowProps {
  label: string;
  value: string;
  valueColor?: string;
}

export function ProfileMetricRow({ label, value, valueColor }: ProfileMetricRowProps) {
  const colors = useColors();

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.value, { color: valueColor ?? colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: {
    flex: 1,
    fontSize: 14,
  },
  value: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "right",
  },
});

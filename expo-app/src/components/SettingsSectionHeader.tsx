import React from "react";
import { StyleSheet, View } from "react-native";
import { SectionTitle } from "./SectionTitle";

interface SettingsSectionHeaderProps {
  title: string;
  actions?: React.ReactNode;
}

export function SettingsSectionHeader({ title, actions }: SettingsSectionHeaderProps) {
  return (
    <View style={styles.row}>
      <SectionTitle style={styles.title}>{title}</SectionTitle>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
    flexWrap: "wrap",
  },
  title: { flex: 1, marginBottom: 0 },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "flex-end",
  },
});

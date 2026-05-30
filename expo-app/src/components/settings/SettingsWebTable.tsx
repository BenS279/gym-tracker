import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useColors, useTheme } from "../../theme/ThemeContext";

interface SettingsWebTableProps {
  headers: string[];
  children: React.ReactNode;
}

export function isSettingsWebTable(): boolean {
  return Platform.OS === "web";
}

export function webInputStyle(colors: ReturnType<typeof useColors>): React.CSSProperties {
  return {
    width: "100%",
    minWidth: 120,
    minHeight: 40,
    borderRadius: 10,
    border: `1px solid ${colors.border}`,
    backgroundColor: colors.inputBg,
    color: colors.text,
    padding: "8px 10px",
    fontSize: 14,
    boxSizing: "border-box",
  };
}

export function SettingsWebTable({ headers, children }: SettingsWebTableProps) {
  const colors = useColors();
  const { settings } = useTheme();

  if (Platform.OS !== "web") {
    return null;
  }

  const thStyle: React.CSSProperties = {
    border: `1px solid ${colors.border}`,
    padding: 10,
    textAlign: "left",
    verticalAlign: "top",
    fontSize: 13,
    color: colors.muted,
    fontWeight: 700,
    background: settings.mode === "light" ? "rgba(255,255,255,0.65)" : "rgba(0,0,0,0.1)",
  };

  return (
    <View style={styles.wrap}>
      {/* @ts-expect-error RN Web table element */}
      <table className="data-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 15 }}>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} style={thStyle}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </View>
  );
}

export function settingsTdStyle(colors: ReturnType<typeof useColors>, mode: "dark" | "light"): React.CSSProperties {
  return {
    border: `1px solid ${colors.border}`,
    padding: 10,
    textAlign: "left",
    verticalAlign: "top",
    color: colors.text,
    background: mode === "light" ? "rgba(255,255,255,0.65)" : "rgba(0,0,0,0.1)",
  };
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 12,
    overflow: "scroll",
    width: "100%",
  },
});

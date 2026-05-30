import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import * as DevDate from "../lib/devDate";
import { FormInput } from "./FormInput";
import { GhostButton } from "./GhostButton";
import { MutedText } from "./MutedText";
import { PrimaryButton } from "./PrimaryButton";
import { useColors } from "../theme/ThemeContext";

interface DevDatePanelProps {
  compact?: boolean;
}

export function DevDatePanel({ compact }: DevDatePanelProps) {
  const colors = useColors();
  const [enabled, setEnabledState] = useState(false);
  const [dateInput, setDateInput] = useState("");
  const [status, setStatus] = useState("");

  const refresh = useCallback(async () => {
    const on = await DevDate.isEnabled();
    setEnabledState(on);
    const stored = await DevDate.getStoredOverride();
    setDateInput(stored ?? DevDate.realTodayISO());
    setStatus(await DevDate.statusText());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!enabled && compact) {
    return null;
  }

  return (
    <View style={styles.wrap}>
      {!compact ? (
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, { color: colors.text }]}>
            Enable developer mode
          </Text>
          <Switch
            value={enabled}
            onValueChange={async (value) => {
              await DevDate.setEnabled(value);
              if (!value) await DevDate.clearOverride();
              await refresh();
            }}
            trackColor={{ false: colors.border, true: colors.accent }}
          />
        </View>
      ) : null}

      {enabled ? (
        <View style={styles.controls}>
          <MutedText>
            Pretend today is a different date to test coaching roadmap sync, daily
            check-in streaks, and related week logic.
          </MutedText>
          <FormInput
            label="Simulated date"
            value={dateInput}
            onChangeText={setDateInput}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
          />
          <View style={styles.actions}>
            <PrimaryButton
              title="Apply date"
              onPress={async () => {
                await DevDate.setOverride(dateInput);
                await refresh();
              }}
              style={styles.flexBtn}
            />
            <GhostButton
              title="Use real date"
              onPress={async () => {
                await DevDate.clearOverride();
                await refresh();
              }}
              style={styles.flexBtn}
            />
          </View>
          <MutedText>{status}</MutedText>
        </View>
      ) : compact ? null : (
        <MutedText>{status}</MutedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  toggleLabel: { fontSize: 15, fontWeight: "500", flex: 1 },
  controls: { gap: 10 },
  actions: { flexDirection: "row", gap: 8 },
  flexBtn: { flex: 1 },
});

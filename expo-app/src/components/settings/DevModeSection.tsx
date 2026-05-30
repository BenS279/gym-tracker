import React, { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";
import * as DevDate from "../../lib/devDate";
import { Card } from "../Card";
import { FormInput } from "../FormInput";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SectionTitle } from "../SectionTitle";
import { useColors } from "../../theme/ThemeContext";

export function DevModeSection() {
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

  const toggleEnabled = async (value: boolean) => {
    await DevDate.setEnabled(value);
    if (!value) {
      await DevDate.clearOverride();
    }
    await refresh();
  };

  const applyDate = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
      Alert.alert("Invalid date", "Use YYYY-MM-DD format.");
      return;
    }
    await DevDate.setOverride(dateInput);
    await refresh();
  };

  const resetDate = async () => {
    await DevDate.clearOverride();
    await refresh();
  };

  return (
    <Card>
      <SectionTitle style={{ marginBottom: 8 }}>Developer</SectionTitle>
      <MutedText>
        Simulate a different &ldquo;today&rdquo; to test coaching roadmap sync, daily
        check-in streaks, and related features. Turn off before normal use.
      </MutedText>

      <View style={styles.toggleRow}>
        <Text style={[styles.toggleLabel, { color: colors.text }]}>
          Enable developer mode
        </Text>
        <Switch
          value={enabled}
          onValueChange={toggleEnabled}
          trackColor={{ false: colors.border, true: colors.accent }}
        />
      </View>

      {enabled ? (
        <View style={styles.controls}>
          <MutedText style={{ marginBottom: 8 }}>
            Pretend today is a different date to test week logic and streaks.
          </MutedText>
          <FormInput
            label="Simulated date"
            value={dateInput}
            onChangeText={setDateInput}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
          />
          <View style={styles.actions}>
            <PrimaryButton title="Apply date" onPress={applyDate} style={styles.flexBtn} />
            <GhostButton title="Use real date" onPress={resetDate} style={styles.flexBtn} />
          </View>
        </View>
      ) : null}

      <MutedText style={{ marginTop: 10 }}>{status}</MutedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    gap: 12,
  },
  toggleLabel: { fontSize: 16, fontWeight: "500", flex: 1 },
  controls: { marginTop: 14, gap: 10 },
  actions: { flexDirection: "row", gap: 8 },
  flexBtn: { flex: 1 },
});

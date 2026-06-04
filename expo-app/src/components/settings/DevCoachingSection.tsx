import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { useAuth } from "../../theme/AuthContext";
import {
  loadDevCoaching,
  saveDevCoaching,
  statusText,
  type DevCoachingSettings,
} from "../../lib/devCoaching";
import { Card } from "../Card";
import { MutedText } from "../MutedText";
import { SectionTitle } from "../SectionTitle";
import { useColors } from "../../theme/ThemeContext";

export function DevCoachingSection() {
  const colors = useColors();
  const { refreshDevCoaching } = useAuth();
  const [settings, setSettings] = useState<DevCoachingSettings>({
    enabled: false,
    simulateCoached: false,
    simulateCoachManagesPlans: true,
  });
  const [status, setStatus] = useState("");

  const refresh = useCallback(async () => {
    const next = await loadDevCoaching();
    setSettings(next);
    setStatus(await statusText(next));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const persist = async (next: DevCoachingSettings) => {
    await saveDevCoaching(next);
    setSettings(next);
    setStatus(await statusText(next));
    await refreshDevCoaching();
  };

  return (
    <Card>
      <SectionTitle style={{ marginBottom: 8 }}>Coaching (testing)</SectionTitle>
      <MutedText>
        Override whether the app treats you as a coached client. Does not change the database —
        only this device. Use to test coach-managed vs self-serve flows.
      </MutedText>

      <View style={styles.toggleRow}>
        <Text style={[styles.toggleLabel, { color: colors.text }]}>
          Enable coaching override
        </Text>
        <Switch
          value={settings.enabled}
          onValueChange={(enabled) =>
            void persist({
              ...settings,
              enabled,
              simulateCoached: enabled ? settings.simulateCoached : false,
            })
          }
          trackColor={{ false: colors.border, true: colors.accent }}
        />
      </View>

      {settings.enabled ? (
        <>
          <View style={styles.toggleRow}>
            <Text style={[styles.toggleLabel, { color: colors.text }]}>
              Simulate having a coach
            </Text>
            <Switch
              value={settings.simulateCoached}
              onValueChange={(simulateCoached) =>
                void persist({ ...settings, simulateCoached })
              }
              trackColor={{ false: colors.border, true: colors.accent }}
            />
          </View>

          {settings.simulateCoached ? (
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleLabel, { color: colors.text }]}>
                Coach manages plans
              </Text>
              <Switch
                value={settings.simulateCoachManagesPlans}
                onValueChange={(simulateCoachManagesPlans) =>
                  void persist({ ...settings, simulateCoachManagesPlans })
                }
                trackColor={{ false: colors.border, true: colors.accent }}
              />
            </View>
          ) : null}
        </>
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
});

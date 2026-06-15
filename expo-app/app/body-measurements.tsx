import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { CheckInDateField } from "../src/components/CheckInDateField";
import { MutedText } from "../src/components/MutedText";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import * as DevDate from "../src/lib/devDate";
import { useColors } from "../src/theme/ThemeContext";

interface Measurements {
  waistCm: number | null;
  chestCm: number | null;
  hipsCm: number | null;
  armsCm: number | null;
}

const FIELDS: { key: keyof Measurements; label: string }[] = [
  { key: "waistCm", label: "Waist" },
  { key: "chestCm", label: "Chest" },
  { key: "hipsCm", label: "Hips" },
  { key: "armsCm", label: "Arms" },
];

const EMPTY: Measurements = {
  waistCm: null,
  chestCm: null,
  hipsCm: null,
  armsCm: null,
};

function formatMeasurements(values: Measurements): string {
  const parts = FIELDS.map(({ key, label }) => {
    const value = values[key];
    if (value == null) return null;
    return `${label.replace(" (cm)", "")}: ${value} cm`;
  }).filter(Boolean);
  return parts.length ? parts.join(" · ") : "No measurements";
}

export default function BodyMeasurementsScreen() {
  const colors = useColors();
  const [date, setDate] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [values, setValues] = useState<Measurements>(EMPTY);
  const [history, setHistory] = useState<Array<{ date: string; measurements: Measurements }>>([]);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [loading, setLoading] = useState(true);
  const dirtyRef = useRef(false);
  const hydratingRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadHistory = useCallback(async () => {
    const data = await apiFetch<{ entries: Array<{ date: string; measurements: Measurements }> }>(
      "/body-measurements.php"
    );
    setHistory(data.entries || []);
  }, []);

  const loadDate = useCallback(async (dateStr: string) => {
    hydratingRef.current = true;
    dirtyRef.current = false;
    const data = await apiFetch<{ entry: { measurements: Measurements } | null }>(
      `/body-measurements.php?date=${encodeURIComponent(dateStr)}`
    );
    setValues(data.entry?.measurements ?? EMPTY);
    hydratingRef.current = false;
  }, []);

  const bootstrap = useCallback(async () => {
    const today = await DevDate.todayISO();
    setMaxDate(today);
    setDate(today);
    await Promise.all([loadHistory(), loadDate(today)]);
  }, [loadDate, loadHistory]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      bootstrap()
        .catch((err) => {
          setHint(err instanceof Error ? err.message : "Could not load measurements.", true);
          setHintError(true);
        })
        .finally(() => setLoading(false));
    }, [bootstrap])
  );

  const save = useCallback(async () => {
    if (!date || !dirtyRef.current) return;
    try {
      await apiFetch(`/body-measurements.php?date=${encodeURIComponent(date)}`, {
        method: "POST",
        body: values,
      });
      dirtyRef.current = false;
      setHint("");
      setHintError(false);
      await loadHistory();
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save.", true);
      setHintError(true);
    }
  }, [date, loadHistory, values]);

  useEffect(() => {
    if (hydratingRef.current || !dirtyRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void save();
    }, 500);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [values, date, save]);

  const handleDateChange = async (next: string) => {
    setDate(next);
    try {
      await loadDate(next);
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load day.", true);
      setHintError(true);
    }
  };

  const updateField = (key: keyof Measurements, text: string) => {
    dirtyRef.current = true;
    const trimmed = text.trim();
    let parsed: number | null = null;
    if (trimmed !== "") {
      const n = Number(trimmed.replace(",", "."));
      parsed = Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
    }
    setValues((prev) => ({
      ...prev,
      [key]: parsed,
    }));
  };

  return (
    <Screen>
      <AppHeader title="Body Measurements" subtitle="Track size changes over time" back />

      <Card>
        <SectionTitle style={{ marginBottom: 8 }}>Log measurements</SectionTitle>
        <CheckInDateField value={date} maxDate={maxDate} onChange={(v) => void handleDateChange(v)} />
        {FIELDS.map(({ key, label }) => (
          <View key={key} style={styles.field}>
            <MutedText>{label}</MutedText>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                },
              ]}
              value={values[key] != null ? String(values[key]) : ""}
              onChangeText={(text) => updateField(key, text)}
              keyboardType="decimal-pad"
              placeholder="Optional"
              placeholderTextColor={colors.muted}
            />
          </View>
        ))}
        <MutedText style={{ marginTop: 8 }}>All measurements are in centimeters. Enter at least one value — changes save automatically.</MutedText>
        {hint ? <MutedText error={hintError} style={{ marginTop: 8 }}>{hint}</MutedText> : null}
      </Card>

      <Card>
        <SectionTitle style={{ marginBottom: 8 }}>History</SectionTitle>
        {loading ? (
          <MutedText>Loading…</MutedText>
        ) : history.length === 0 ? (
          <MutedText>No measurements logged yet.</MutedText>
        ) : (
          history.map((entry) => (
            <View key={entry.date} style={styles.historyRow}>
              <MutedText>{entry.date}</MutedText>
              <MutedText>{formatMeasurements(entry.measurements)}</MutedText>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6, marginTop: 12 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
  },
  historyRow: {
    gap: 4,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});

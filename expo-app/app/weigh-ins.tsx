import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { CheckInDateField } from "../src/components/CheckInDateField";
import { MutedText } from "../src/components/MutedText";
import { ProfileProgressChart } from "../src/components/profile/ProfileProgressChart";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { type DailyLogEntry } from "../src/lib/dailyFormConfig";
import * as DevDate from "../src/lib/devDate";
import { addDays, getCurrentWeekStart, getWeekDates, toISO } from "../src/lib/date";
import type { ProfileProgress, ProgressPoint } from "../src/lib/profileStats";
import {
  bodyweightDisplayToKg,
  bodyweightUnitLabel,
  kgToBodyweightDisplay,
} from "../src/lib/units";
import { useUnits } from "../src/theme/UnitsContext";
import { useColors } from "../src/theme/ThemeContext";

const PROGRESS_WEEKS = 8;

function buildWeightSeries(entries: DailyLogEntry[]): ProfileProgress {
  const byDate: Record<string, DailyLogEntry> = {};
  entries.forEach((entry) => {
    if (entry?.date) byDate[String(entry.date).slice(0, 10)] = entry;
  });
  const currentWeekStart = getCurrentWeekStart();
  const weight: ProgressPoint[] = [];

  for (let offset = PROGRESS_WEEKS - 1; offset >= 0; offset -= 1) {
    const weekStart = addDays(currentWeekStart, -7 * offset);
    const weekStartIso = toISO(weekStart);
    const dates = getWeekDates(weekStart);
    const values = dates
      .map((date) => byDate[date]?.weightKg)
      .filter(
        (value): value is number =>
          value != null && value !== "" && Number.isFinite(Number(value))
      )
      .map(Number)
      .filter((value) => value >= 25 && value <= 400);
    const avg = values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null;
    weight.push({
      label: weekStart.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      weekStart: weekStartIso,
      value: avg,
    });
  }

  return { weight, steps: [], workouts: [] };
}

export default function WeighInsScreen() {
  const colors = useColors();
  const { bodyweightUnit } = useUnits();
  const [date, setDate] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [weightInput, setWeightInput] = useState("");
  const [entries, setEntries] = useState<DailyLogEntry[]>([]);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [loading, setLoading] = useState(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);
  const hydratingRef = useRef(false);

  const progress = useMemo(() => buildWeightSeries(entries), [entries]);
  const recentEntries = useMemo(
    () =>
      [...entries]
        .filter((entry) => entry.weightKg != null && entry.weightKg !== "")
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
        .slice(0, 14),
    [entries]
  );

  const loadAll = useCallback(async () => {
    hydratingRef.current = true;
    dirtyRef.current = false;
    const data = await apiFetch<{ entries: DailyLogEntry[] }>("/daily-log.php");
    setEntries(data.entries || []);
    const today = await DevDate.todayISO();
    setMaxDate(today);
    setDate(today);
    const todayEntry = (data.entries || []).find((e) => String(e.date).slice(0, 10) === today);
    const display = kgToBodyweightDisplay(
      todayEntry?.weightKg != null ? Number(todayEntry.weightKg) : null,
      bodyweightUnit
    );
    setWeightInput(display != null ? String(display) : "");
    hydratingRef.current = false;
  }, [bodyweightUnit]);

  const persistWeight = useCallback(async () => {
    if (!date || dirtyRef.current === false) return;
    const kg = bodyweightDisplayToKg(weightInput, bodyweightUnit);
    if (kg == null) {
      setHint("Enter a valid weight.", true);
      return;
    }
    try {
      const existing = await apiFetch<{ entry: DailyLogEntry | null }>(
        `/daily-log.php?date=${encodeURIComponent(date)}`
      );
      const prev = existing.entry ?? { date };
      await apiFetch(`/daily-log.php?date=${encodeURIComponent(date)}`, {
        method: "POST",
        body: { ...prev, weightKg: kg },
      });
      dirtyRef.current = false;
      setHint("");
      setHintError(false);
      await loadAll();
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save weight.", true);
      setHintError(true);
    }
  }, [bodyweightUnit, date, loadAll, weightInput]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadAll()
        .catch((err) => {
          setHint(err instanceof Error ? err.message : "Could not load weigh-ins.", true);
          setHintError(true);
        })
        .finally(() => setLoading(false));
    }, [loadAll])
  );

  useEffect(() => {
    if (hydratingRef.current || !dirtyRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void persistWeight();
    }, 500);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [weightInput, date, persistWeight]);

  const handleDateChange = async (next: string) => {
    setDate(next);
    dirtyRef.current = false;
    const entry = entries.find((e) => String(e.date).slice(0, 10) === next);
    const display = kgToBodyweightDisplay(
      entry?.weightKg != null ? Number(entry.weightKg) : null,
      bodyweightUnit
    );
    setWeightInput(display != null ? String(display) : "");
    setHint("");
  };

  return (
    <Screen>
      <AppHeader title="Weigh-ins" subtitle="Track weight over time" back />

      <Card>
        <SectionTitle style={{ marginBottom: 8 }}>Weight trend</SectionTitle>
        <MutedText style={{ marginBottom: 8 }}>
          Weekly average from your daily check-ins and weigh-ins.
        </MutedText>
        {!loading ? (
          <ProfileProgressChart progress={progress} bodyweightUnit={bodyweightUnit} />
        ) : (
          <MutedText>Loading…</MutedText>
        )}
      </Card>

      <Card>
        <SectionTitle style={{ marginBottom: 8 }}>Log weight</SectionTitle>
        <CheckInDateField value={date} maxDate={maxDate} onChange={(v) => void handleDateChange(v)} />
        <View style={styles.field}>
          <MutedText>Weight ({bodyweightUnitLabel(bodyweightUnit)})</MutedText>
          <TextInput
            style={[
              styles.input,
              {
                color: colors.text,
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
              },
            ]}
            value={weightInput}
            onChangeText={(text) => {
              dirtyRef.current = true;
              setWeightInput(text);
            }}
            keyboardType="decimal-pad"
            placeholder={`e.g. ${bodyweightUnit === "lb" ? "180" : "82"}`}
            placeholderTextColor={colors.muted}
          />
        </View>
        <MutedText>Changes save automatically.</MutedText>
        {hint ? <MutedText error={hintError} style={{ marginTop: 8 }}>{hint}</MutedText> : null}
      </Card>

      <Card>
        <SectionTitle style={{ marginBottom: 8 }}>Recent entries</SectionTitle>
        {recentEntries.length === 0 ? (
          <MutedText>No weigh-ins logged yet.</MutedText>
        ) : (
          recentEntries.map((entry) => {
            const display = kgToBodyweightDisplay(Number(entry.weightKg), bodyweightUnit);
            return (
              <View key={String(entry.date)} style={styles.row}>
                <MutedText>{String(entry.date).slice(0, 10)}</MutedText>
                <MutedText>
                  {display != null ? `${display} ${bodyweightUnitLabel(bodyweightUnit)}` : "—"}
                </MutedText>
              </View>
            );
          })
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
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
});

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { CheckInDateField } from "../src/components/CheckInDateField";
import { MutedText } from "../src/components/MutedText";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { WeighInLogbookTable } from "../src/components/WeighInLogbookTable";
import { type DailyLogEntry } from "../src/lib/dailyFormConfig";
import * as DevDate from "../src/lib/devDate";
import { buildWeighInLogbook } from "../src/lib/weighInLogbook";
import {
  bodyweightDisplayToKg,
  bodyweightPlaceholder,
  bodyweightUnitLabel,
  kgToBodyweightDisplay,
} from "../src/lib/units";
import { useUnits } from "../src/theme/UnitsContext";
import { useColors } from "../src/theme/ThemeContext";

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

  const logbookMonths = useMemo(
    () => buildWeighInLogbook(entries, bodyweightUnit),
    [entries, bodyweightUnit]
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
      <AppHeader title="Logbook" subtitle="Weigh-ins" back />

      <Card>
        <SectionTitle style={{ marginBottom: 10 }}>Daily weigh in</SectionTitle>
        <View style={styles.dailyRow}>
          <View style={styles.dateField}>
            <CheckInDateField value={date} maxDate={maxDate} onChange={(v) => void handleDateChange(v)} />
          </View>
          <View style={styles.weightField}>
            <MutedText style={styles.weightLabel}>Weight ({bodyweightUnitLabel(bodyweightUnit)})</MutedText>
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
              placeholder={bodyweightPlaceholder(bodyweightUnit)}
              placeholderTextColor={colors.muted}
            />
          </View>
        </View>
        <MutedText style={{ marginTop: 8 }}>Changes save automatically.</MutedText>
        {hint ? (
          <MutedText error={hintError} style={{ marginTop: 8 }}>
            {hint}
          </MutedText>
        ) : null}
      </Card>

      {!loading ? (
        <WeighInLogbookTable months={logbookMonths} />
      ) : (
        <Card>
          <MutedText>Loading logbook…</MutedText>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dailyRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-end",
  },
  dateField: {
    flex: 1.1,
  },
  weightField: {
    flex: 1,
    gap: 6,
  },
  weightLabel: {
    fontSize: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
  },
});

import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { CheckInDateField } from "../src/components/CheckInDateField";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { WeighInLogbookTable } from "../src/components/WeighInLogbookTable";
import { type DailyLogEntry } from "../src/lib/dailyFormConfig";
import { hasDailyCheckInOnHome } from "../src/lib/clientAppConfig";
import * as DevDate from "../src/lib/devDate";
import { buildWeighInLogbook } from "../src/lib/weighInLogbook";
import {
  bodyweightDisplayToKg,
  bodyweightPlaceholder,
  bodyweightUnitLabel,
  kgToBodyweightDisplay,
} from "../src/lib/units";
import { useClientApp } from "../src/theme/ClientAppContext";
import { useUnits } from "../src/theme/UnitsContext";
import { useColors } from "../src/theme/ThemeContext";
import { Link } from "expo-router";

export default function WeighInsScreen() {
  const colors = useColors();
  const { config } = useClientApp();
  const { bodyweightUnit } = useUnits();
  const dailyCheckInOnHome = useMemo(() => hasDailyCheckInOnHome(config), [config]);
  const [date, setDate] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [weightInput, setWeightInput] = useState("");
  const [entries, setEntries] = useState<DailyLogEntry[]>([]);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const logbookMonths = useMemo(
    () => buildWeighInLogbook(entries, bodyweightUnit),
    [entries, bodyweightUnit]
  );

  const loadAll = useCallback(async () => {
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
  }, [bodyweightUnit]);

  const submitWeight = useCallback(async () => {
    if (!date) {
      setHint("Choose a date.", true);
      return;
    }
    const kg = bodyweightDisplayToKg(weightInput, bodyweightUnit);
    if (kg == null) {
      setHint("Enter a valid weight.", true);
      return;
    }
    setSaving(true);
    setHint("");
    setHintError(false);
    try {
      const existing = await apiFetch<{ entry: DailyLogEntry | null }>(
        `/daily-log.php?date=${encodeURIComponent(date)}`
      );
      const prev = existing.entry ?? { date };
      await apiFetch(`/daily-log.php?date=${encodeURIComponent(date)}`, {
        method: "POST",
        body: { ...prev, weightKg: kg },
      });
      setHint("Weight saved.");
      setHintError(false);
      await loadAll();
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save weight.", true);
      setHintError(true);
    } finally {
      setSaving(false);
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

  const handleDateChange = (next: string) => {
    setDate(next);
    const entry = entries.find((e) => String(e.date).slice(0, 10) === next);
    const display = kgToBodyweightDisplay(
      entry?.weightKg != null ? Number(entry.weightKg) : null,
      bodyweightUnit
    );
    setWeightInput(display != null ? String(display) : "");
    setHint("");
    setHintError(false);
  };

  return (
    <Screen>
      <AppHeader title="Logbook" subtitle="Weigh-ins" back />

      {!dailyCheckInOnHome ? (
        <Card>
          <SectionTitle style={{ marginBottom: 10 }}>Daily weigh in</SectionTitle>
          <View style={styles.field}>
            <MutedText style={styles.fieldLabel}>Date</MutedText>
            <CheckInDateField value={date} maxDate={maxDate} onChange={handleDateChange} />
          </View>
          <View style={styles.field}>
            <MutedText style={styles.fieldLabel}>
              Weight ({bodyweightUnitLabel(bodyweightUnit)})
            </MutedText>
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
              onChangeText={setWeightInput}
              keyboardType="decimal-pad"
              placeholder={bodyweightPlaceholder(bodyweightUnit)}
              placeholderTextColor={colors.muted}
            />
          </View>
          <PrimaryButton
            title="Submit"
            onPress={() => void submitWeight()}
            loading={saving}
            style={styles.submitBtn}
          />
          {hint ? (
            <MutedText error={hintError} style={{ marginTop: 8 }}>
              {hint}
            </MutedText>
          ) : null}
        </Card>
      ) : (
        <Card>
          <MutedText>
            Log your weight via{" "}
            <Link href="/check-in" style={{ color: colors.accent }}>
              Daily Check in
            </Link>
            .
          </MutedText>
        </Card>
      )}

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
  field: {
    gap: 6,
    marginBottom: 12,
    width: "100%",
    minWidth: 0,
  },
  fieldLabel: {
    fontSize: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
    width: "100%",
  },
  submitBtn: {
    marginTop: 4,
  },
});

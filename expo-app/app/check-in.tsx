import React, { useCallback, useRef, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import {
  applyBodyweightFieldLabels,
  emptyFormValues,
  loadConfig,
  validateFormValues,
  valuesToPayload,
  writeFormValues,
  type FormField,
  type FormValues,
} from "../src/lib/dailyFormConfig";
import * as DevDate from "../src/lib/devDate";
import { notifyStreakShouldRefresh } from "../src/lib/streakEvents";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { CheckInDateField } from "../src/components/CheckInDateField";
import { CheckInFields } from "../src/components/CheckInFields";
import { GhostButton } from "../src/components/GhostButton";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { useUnits } from "../src/theme/UnitsContext";
import { useColors } from "../src/theme/ThemeContext";

export default function CheckInScreen() {
  const colors = useColors();
  const { bodyweightUnit } = useUnits();
  const [fields, setFields] = useState<FormField[]>([]);
  const [values, setValues] = useState<FormValues>({});
  const [date, setDate] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [futureModal, setFutureModal] = useState(false);
  const [successModal, setSuccessModal] = useState(false);

  const fieldsRef = useRef<FormField[]>([]);
  const dateRef = useRef("");
  const bootstrappedRef = useRef(false);

  const setStatus = (msg: string, isError = false) => {
    setHint(msg);
    setHintError(isError);
  };

  const isFutureDate = async (dateStr: string) => {
    const today = await DevDate.todayISO();
    return Boolean(dateStr) && dateStr > today;
  };

  const loadEntryForDate = async (dateStr: string, fieldList: FormField[]) => {
    if (await isFutureDate(dateStr)) {
      setValues(emptyFormValues(fieldList));
      return;
    }
    const data = await apiFetch<{ entry: Record<string, unknown> | null }>(
      `/daily-log.php?date=${encodeURIComponent(dateStr)}`
    );
    setValues(writeFormValues(data.entry, fieldList, { bodyweightUnit }));
  };

  const applyDateLimits = async () => {
    const today = await DevDate.todayISO();
    setMaxDate(today);
    return today;
  };

  const bootstrap = async () => {
    setLoading(true);
    try {
      const config = applyBodyweightFieldLabels(await loadConfig(), bodyweightUnit);
      setFields(config);
      fieldsRef.current = config;
      const today = await applyDateLimits();
      setDate(today);
      dateRef.current = today;
      setValues(emptyFormValues(config));
      setStatus("");
      bootstrappedRef.current = true;
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not load form.", true);
    } finally {
      setLoading(false);
    }
  };

  const refreshOnFocus = async () => {
    try {
      const config = applyBodyweightFieldLabels(await loadConfig(), bodyweightUnit);
      setFields(config);
      fieldsRef.current = config;
      await applyDateLimits();
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not refresh form.", true);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (!bootstrappedRef.current) {
        bootstrap();
      } else {
        refreshOnFocus();
      }
    }, [])
  );

  const handleDateChange = async (next: string) => {
    setDate(next);
    dateRef.current = next;
    if (await isFutureDate(next)) {
      setFutureModal(true);
      return;
    }
    try {
      await loadEntryForDate(next, fieldsRef.current);
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not load entry.", true);
    }
  };

  const handleChange = (key: string, value: string | number | boolean | null) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const clearForm = async () => {
    const today = await applyDateLimits();
    setDate(today);
    dateRef.current = today;
    setValues(emptyFormValues(fieldsRef.current));
    setStatus("");
  };

  const save = async () => {
    if (!date) {
      setStatus("Please choose a date.", true);
      return;
    }
    if (await isFutureDate(date)) {
      setFutureModal(true);
      return;
    }

    setSaving(true);
    try {
      validateFormValues(values, fieldsRef.current);
      await apiFetch(`/daily-log.php?date=${encodeURIComponent(date)}`, {
        method: "POST",
        body: valuesToPayload(values, fieldsRef.current, { bodyweightUnit }),
      });
      setSuccessModal(true);
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not save.", true);
    } finally {
      setSaving(false);
    }
  };

  const resetFutureDate = async () => {
    const today = await applyDateLimits();
    setDate(today);
    dateRef.current = today;
    setFutureModal(false);
    setValues(emptyFormValues(fieldsRef.current));
    setStatus("");
  };

  return (
    <Screen>
      <AppHeader subtitle="Daily Check in" back />

      <Card>
        <SectionTitle>Today&apos;s check in</SectionTitle>

        <View style={styles.field}>
          <CheckInDateField value={date} maxDate={maxDate} onChange={handleDateChange} />
        </View>

        {loading ? (
          <MutedText style={{ marginBottom: 12 }}>Loading form…</MutedText>
        ) : (
          <CheckInFields fields={fields} values={values} onChange={handleChange} />
        )}

        <View style={styles.actions}>
          <PrimaryButton
            title="Save daily check in"
            onPress={save}
            loading={saving}
            disabled={loading}
            style={styles.actionBtn}
          />
          <GhostButton title="Clear form" onPress={clearForm} style={styles.actionBtn} />
        </View>

        {hint ? <MutedText error={hintError}>{hint}</MutedText> : null}
      </Card>

      <Modal visible={futureModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBody, { backgroundColor: colors.panel }]}>
            <SectionTitle style={{ marginBottom: 0 }}>Can&apos;t check in yet</SectionTitle>
            <MutedText style={{ marginTop: 10 }}>
              You can&apos;t check in for a future date. Choose today or an earlier day.
            </MutedText>
            <PrimaryButton title="OK" onPress={resetFutureDate} style={{ marginTop: 18 }} />
          </View>
        </View>
      </Modal>

      <Modal visible={successModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBody, { backgroundColor: colors.panel }]}>
            <SectionTitle style={{ marginBottom: 0 }}>Check in submitted</SectionTitle>
            <MutedText style={{ marginTop: 10 }}>
              Your daily check in has been saved.
            </MutedText>
            <PrimaryButton
              title="OK"
              onPress={() => {
                setSuccessModal(false);
                notifyStreakShouldRefresh();
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace("/(tabs)");
                }
              }}
              style={{ marginTop: 18 }}
            />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8, marginBottom: 16 },
  actions: { gap: 10, marginTop: 8 },
  actionBtn: { width: "100%" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalBody: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 16,
    padding: 20,
  },
});

import React, { useCallback, useRef, useState } from "react";
import { Modal, Platform, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { CheckInFields } from "../src/components/CheckInFields";
import { GhostButton } from "../src/components/GhostButton";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import * as DevDate from "../src/lib/devDate";
import {
  emptyWeeklyValues,
  loadWeeklyConfig,
  photoWeeklyFields,
  standardWeeklyFields,
  valuesToWeeklyPayload,
  writeWeeklyValues,
  type WeeklyFormField,
} from "../src/lib/weeklyFormConfig";
import type { FormValues } from "../src/lib/dailyFormConfig";
import { useColors } from "../src/theme/ThemeContext";

function mondayOnOrBefore(iso: string): string {
  const dt = new Date(`${iso}T12:00:00`);
  const day = dt.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  dt.setUTCDate(dt.getUTCDate() - diff);
  return dt.toISOString().slice(0, 10);
}

export default function WeeklyCheckInScreen() {
  const colors = useColors();
  const [fields, setFields] = useState<WeeklyFormField[]>([]);
  const [values, setValues] = useState<FormValues>({});
  const [weekStart, setWeekStart] = useState("");
  const [checkInDayLabel, setCheckInDayLabel] = useState("");
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [successModal, setSuccessModal] = useState(false);
  const fieldsRef = useRef<WeeklyFormField[]>([]);
  const weekRef = useRef("");

  const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const { fields: loaded, weeklyCheckInDay } = await loadWeeklyConfig();
      setFields(loaded);
      fieldsRef.current = loaded;
      const today = await DevDate.todayISO();
      const week = mondayOnOrBefore(today);
      setWeekStart(week);
      weekRef.current = week;
      setCheckInDayLabel(weekdayNames[weeklyCheckInDay] ?? "Sunday");
      setValues(emptyWeeklyValues(loaded));
      const data = await apiFetch<{ entry: Record<string, unknown> | null }>(
        `/weekly-check-in.php?week=${encodeURIComponent(week)}`
      );
      setValues(writeWeeklyValues(data.entry, loaded));
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load form.", true);
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void bootstrap();
    }, [bootstrap])
  );

  const handleChange = (key: string, value: string | number | boolean | null) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const pickPhotoWeb = (key: string) => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      setHint("Photo upload is available on web for now.", true);
      setHintError(true);
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : null;
        handleChange(key, result);
        setHint("");
        setHintError(false);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const save = async () => {
    if (!weekRef.current) return;
    setSaving(true);
    setHint("");
    try {
      await apiFetch("/weekly-check-in.php", {
        method: "POST",
        body: {
          weekStart: weekRef.current,
          ...valuesToWeeklyPayload(values, fieldsRef.current),
        },
      });
      setSuccessModal(true);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save.", true);
      setHintError(true);
    } finally {
      setSaving(false);
    }
  };

  const standardFields = standardWeeklyFields(fields);
  const photoFields = photoWeeklyFields(fields);

  return (
    <Screen>
      <AppHeader subtitle="Weekly Check in" back />

      <Card>
        <SectionTitle>This week&apos;s check in</SectionTitle>
        <MutedText style={{ marginBottom: 12 }}>
          Week starting {weekStart || "…"}. Your coach expects check-ins on {checkInDayLabel}.
        </MutedText>

        {loading ? (
          <MutedText style={{ marginBottom: 12 }}>Loading form…</MutedText>
        ) : (
          <>
            <CheckInFields fields={standardFields} values={values} onChange={handleChange} />
            {photoFields.length > 0 ? (
              <View style={styles.photos}>
                <Text style={[styles.photoHeading, { color: colors.text }]}>Progress photos</Text>
                {photoFields.map((field) => (
                  <View key={field.key} style={styles.photoRow}>
                    <Text style={{ color: colors.text, flex: 1 }}>{field.label}</Text>
                    <GhostButton
                      title={values[field.key] ? "Change photo" : "Add photo"}
                      onPress={() => pickPhotoWeb(field.key)}
                    />
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}

        <View style={styles.actions}>
          <PrimaryButton
            title="Submit weekly check in"
            onPress={save}
            loading={saving}
            disabled={loading}
            style={styles.actionBtn}
          />
        </View>

        {hint ? <MutedText error={hintError}>{hint}</MutedText> : null}
      </Card>

      <Modal visible={successModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBody, { backgroundColor: colors.panel }]}>
            <SectionTitle style={{ marginBottom: 0 }}>Weekly check in submitted</SectionTitle>
            <MutedText style={{ marginTop: 10 }}>Your coach can review it in the portal.</MutedText>
            <PrimaryButton
              title="OK"
              onPress={() => {
                setSuccessModal(false);
                if (router.canGoBack()) router.back();
                else router.replace("/(tabs)");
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
  actions: { gap: 10, marginTop: 8 },
  actionBtn: { width: "100%" },
  photos: { marginTop: 12, gap: 8 },
  photoHeading: { fontWeight: "700", fontSize: 15, marginBottom: 4 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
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

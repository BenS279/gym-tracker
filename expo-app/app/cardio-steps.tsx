import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../src/api/client";
import {
  addDays,
  formatDayOfWeek,
  formatWeekRange,
  getCurrentWeekStart,
  isInWeek,
  toISO,
} from "../src/lib/date";
import type { DailyLogEntry } from "../src/lib/homeStreak";
import { hasDailyCheckInOnHome } from "../src/lib/clientAppConfig";
import {
  emptyFormValues,
  filterCardioStepsFields,
  loadConfig,
  mergeDailyLogPayload,
  validateFormValues,
  writeFormValues,
  type FormField,
  type FormValues,
} from "../src/lib/dailyFormConfig";
import * as DevDate from "../src/lib/devDate";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { CheckInDateField } from "../src/components/CheckInDateField";
import { CheckInFields } from "../src/components/CheckInFields";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { useClientApp } from "../src/theme/ClientAppContext";
import { useColors } from "../src/theme/ThemeContext";

const DEFAULT_TARGETS = {
  stepsTarget: 10000,
  cardioCalories: 200,
  cardioSessions: 4,
};

function formatStepsTarget(val: number): string {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return "10k";
  if (n >= 1000 && n % 1000 === 0) return `${n / 1000}k`;
  return String(n);
}

function formatCardioTarget(calories: number, sessions: number): string {
  const c = Math.round(Number(calories));
  const s = Math.round(Number(sessions));
  if (!Number.isFinite(c) || !Number.isFinite(s)) return "200 x 4";
  return `${c} x ${s}`;
}

export default function CardioStepsScreen() {
  const colors = useColors();
  const { config } = useClientApp();
  const dailyCheckInOnHome = useMemo(() => hasDailyCheckInOnHome(config), [config]);
  const canLogHere = !dailyCheckInOnHome;

  const [allEntries, setAllEntries] = useState<DailyLogEntry[]>([]);
  const [targets, setTargets] = useState(DEFAULT_TARGETS);
  const [weekStart, setWeekStart] = useState(getCurrentWeekStart);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);

  const [logFields, setLogFields] = useState<FormField[]>([]);
  const [logValues, setLogValues] = useState<FormValues>({});
  const [logDate, setLogDate] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [logLoading, setLogLoading] = useState(false);
  const [logSaving, setLogSaving] = useState(false);
  const [futureModal, setFutureModal] = useState(false);
  const [successModal, setSuccessModal] = useState(false);
  const logFieldsRef = useRef<FormField[]>([]);
  const logBootstrappedRef = useRef(false);

  const currentStart = getCurrentWeekStart();
  const canGoNext = toISO(weekStart) < toISO(currentStart);

  const setStatus = (msg: string, isError = false) => {
    setHint(msg);
    setHintError(isError);
  };

  const loadAll = useCallback(async () => {
    try {
      const [logData, targetsData] = await Promise.all([
        apiFetch<{ entries: DailyLogEntry[] }>("/daily-log.php"),
        apiFetch<{ targets?: typeof DEFAULT_TARGETS }>("/cardio-targets.php").catch(() => ({
          targets: DEFAULT_TARGETS,
        })),
      ]);
      setAllEntries(logData.entries || []);
      setTargets({ ...DEFAULT_TARGETS, ...(targetsData.targets || {}) });
      setWeekStart(getCurrentWeekStart());
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not load your log.", true);
    }
  }, []);

  const isFutureDate = async (dateStr: string) => {
    const today = await DevDate.todayISO();
    return Boolean(dateStr) && dateStr > today;
  };

  const loadEntryForDate = async (dateStr: string, fields: FormField[]) => {
    if (await isFutureDate(dateStr)) {
      setLogValues(emptyFormValues(fields));
      return;
    }
    const data = await apiFetch<{ entry: Record<string, unknown> | null }>(
      `/daily-log.php?date=${encodeURIComponent(dateStr)}`
    );
    setLogValues(
      writeFormValues(
        data.entry as Parameters<typeof writeFormValues>[0],
        fields
      )
    );
  };

  const bootstrapLogForm = useCallback(async () => {
    if (!canLogHere) return;
    setLogLoading(true);
    try {
      const fields = filterCardioStepsFields(await loadConfig());
      setLogFields(fields);
      logFieldsRef.current = fields;
      const today = await DevDate.todayISO();
      setMaxDate(today);
      setLogDate(today);
      setLogValues(emptyFormValues(fields));
      logBootstrappedRef.current = true;
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not load logging form.", true);
    } finally {
      setLogLoading(false);
    }
  }, [canLogHere]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useFocusEffect(
    useCallback(() => {
      if (!canLogHere) return;
      if (!logBootstrappedRef.current) {
        bootstrapLogForm();
      }
    }, [bootstrapLogForm, canLogHere])
  );

  const handleLogDateChange = async (next: string) => {
    setLogDate(next);
    if (await isFutureDate(next)) {
      setFutureModal(true);
      return;
    }
    try {
      await loadEntryForDate(next, logFieldsRef.current);
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not load entry.", true);
    }
  };

  const handleLogChange = (key: string, value: string | number | boolean | null) => {
    setLogValues((prev) => ({ ...prev, [key]: value }));
  };

  const saveLog = async () => {
    if (!logDate) {
      setStatus("Please choose a date.", true);
      return;
    }
    if (await isFutureDate(logDate)) {
      setFutureModal(true);
      return;
    }

    const fields = logFieldsRef.current;
    const hasInput = fields.some((field) => {
      const val = logValues[field.key];
      return val != null && val !== "";
    });
    if (!hasInput) {
      setStatus("Enter steps or cardio calories to save.", true);
      return;
    }

    setLogSaving(true);
    try {
      validateFormValues(logValues, fields);
      const existing = await apiFetch<{ entry: Record<string, unknown> | null }>(
        `/daily-log.php?date=${encodeURIComponent(logDate)}`
      );
      await apiFetch(`/daily-log.php?date=${encodeURIComponent(logDate)}`, {
        method: "POST",
        body: mergeDailyLogPayload(existing.entry, logValues, fields),
      });
      await loadAll();
      setSuccessModal(true);
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not save.", true);
    } finally {
      setLogSaving(false);
    }
  };

  const resetFutureDate = async () => {
    const today = await DevDate.todayISO();
    setMaxDate(today);
    setLogDate(today);
    setFutureModal(false);
    setLogValues(emptyFormValues(logFieldsRef.current));
    setStatus("");
  };

  const cardioEntries = allEntries
    .filter((entry) => {
      if (!entry?.date) return false;
      if (!isInWeek(String(entry.date), weekStart)) return false;
      const cardio = entry.cardioCalories;
      return cardio != null && Number(cardio) > 0;
    })
    .sort((a, b) => (String(a.date) < String(b.date) ? 1 : -1));

  return (
    <Screen>
      <AppHeader subtitle="Cardio & Steps" back />

      {canLogHere ? (
        logFields.length > 0 ? (
          <Card>
            <SectionTitle>Log activity</SectionTitle>
            <MutedText style={{ marginBottom: 12 }}>
              Daily check-in is not on your home screen — log steps and cardio here.
            </MutedText>

            <MutedText style={styles.dateLabel}>Date</MutedText>
            <View style={styles.logField}>
              <CheckInDateField value={logDate} maxDate={maxDate} onChange={handleLogDateChange} />
            </View>

            {logLoading ? (
              <MutedText style={{ marginBottom: 12 }}>Loading form…</MutedText>
            ) : (
              <CheckInFields fields={logFields} values={logValues} onChange={handleLogChange} />
            )}

            <PrimaryButton
              title="Save"
              onPress={saveLog}
              loading={logSaving}
              disabled={logLoading}
              style={styles.saveBtn}
            />
          </Card>
        ) : !logLoading ? (
          <Card>
            <SectionTitle>Log activity</SectionTitle>
            <MutedText>
              Steps and cardio logging are disabled in your check-in form. Ask your coach to enable
              them, or turn on Daily Check-in on your home screen.
            </MutedText>
          </Card>
        ) : null
      ) : null}

      <Card>
        <SectionTitle>Weekly targets</SectionTitle>
        <View style={styles.pills}>
          <View style={[styles.pill, { backgroundColor: colors.pillBg }]}>
            <Text style={[styles.pillText, { color: colors.text }]}>
              <Text style={styles.pillStrong}>Steps:</Text>{" "}
              {formatStepsTarget(targets.stepsTarget)}
            </Text>
          </View>
          <View style={[styles.pill, { backgroundColor: colors.pillBg }]}>
            <Text style={[styles.pillText, { color: colors.text }]}>
              <Text style={styles.pillStrong}>Cardio:</Text>{" "}
              {formatCardioTarget(targets.cardioCalories, targets.cardioSessions)}
            </Text>
          </View>
        </View>
      </Card>

      <Card>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <SectionTitle style={{ marginBottom: 0 }}>Cardio completed</SectionTitle>
            <MutedText style={{ marginTop: 6 }}>{formatWeekRange(weekStart)}</MutedText>
          </View>
          <View style={styles.nav}>
            <Pressable
              onPress={() => setWeekStart((s) => addDays(s, -7))}
              style={[styles.navBtn, { borderColor: colors.border }]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={() => {
                if (!canGoNext) return;
                const next = addDays(weekStart, 7);
                setWeekStart(
                  toISO(next) > toISO(currentStart) ? currentStart : next
                );
              }}
              disabled={!canGoNext}
              style={[
                styles.navBtn,
                { borderColor: colors.border, opacity: canGoNext ? 1 : 0.4 },
              ]}
            >
              <Ionicons name="chevron-forward" size={20} color={colors.text} />
            </Pressable>
          </View>
        </View>

        {hint ? <MutedText error={hintError}>{hint}</MutedText> : null}

        {cardioEntries.length === 0 ? (
          <MutedText style={{ marginTop: 12 }}>
            {canLogHere
              ? "No cardio logged this week. Use the form above to add an entry."
              : "No cardio logged this week. Add entries from the Daily Check in page."}
          </MutedText>
        ) : (
          <View style={styles.list}>
            {cardioEntries.map((entry) => (
              <View
                key={String(entry.date)}
                style={[styles.listItem, { borderColor: colors.border }]}
              >
                <Text style={[styles.listDate, { color: colors.text }]}>
                  {formatDayOfWeek(String(entry.date))}
                </Text>
                <Text style={[styles.listMeta, { color: colors.muted }]}>
                  Cardio calories burned:{" "}
                  <Text style={{ color: colors.text }}>
                    {Math.round(Number(entry.cardioCalories))}
                  </Text>
                </Text>
              </View>
            ))}
          </View>
        )}

        {dailyCheckInOnHome ? (
          <MutedText style={{ marginTop: 14 }}>
            Resets each Monday at 00:01. Log cardio via{" "}
            <Link href="/check-in" style={{ color: colors.accent }}>
              Daily Check in
            </Link>
            .
          </MutedText>
        ) : (
          <MutedText style={{ marginTop: 14 }}>Resets each Monday at 00:01.</MutedText>
        )}
      </Card>

      <Modal visible={futureModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBody, { backgroundColor: colors.panel }]}>
            <SectionTitle style={{ marginBottom: 0 }}>Future date</SectionTitle>
            <MutedText style={{ marginTop: 10 }}>
              You cannot log activity for a future date.
            </MutedText>
            <PrimaryButton title="Use today" onPress={resetFutureDate} style={{ marginTop: 18 }} />
          </View>
        </View>
      </Modal>

      <Modal visible={successModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBody, { backgroundColor: colors.panel }]}>
            <SectionTitle style={{ marginBottom: 0 }}>Saved</SectionTitle>
            <MutedText style={{ marginTop: 10 }}>Your activity has been saved.</MutedText>
            <PrimaryButton
              title="OK"
              onPress={() => setSuccessModal(false)}
              style={{ marginTop: 18 }}
            />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  logField: { marginBottom: 12, width: "100%", minWidth: 0 },
  dateLabel: { fontSize: 12, marginBottom: 6 },
  saveBtn: { marginTop: 8 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  pillText: { fontSize: 14 },
  pillStrong: { fontWeight: "700" },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  nav: { flexDirection: "row", gap: 8 },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: { marginTop: 12, gap: 10 },
  listItem: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  listDate: { fontSize: 16, fontWeight: "700" },
  listMeta: { fontSize: 14 },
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

import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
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
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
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
  const [allEntries, setAllEntries] = useState<DailyLogEntry[]>([]);
  const [targets, setTargets] = useState(DEFAULT_TARGETS);
  const [weekStart, setWeekStart] = useState(getCurrentWeekStart);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);

  const currentStart = getCurrentWeekStart();
  const canGoNext = toISO(weekStart) < toISO(currentStart);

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
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load your log.");
      setHintError(true);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const cardioEntries = allEntries
    .filter((entry) => {
      if (!entry?.date) return false;
      if (!isInWeek(String(entry.date), weekStart)) return false;
      const cardio = entry.cardioCalories;
      return cardio != null && cardio !== "" && Number(cardio) > 0;
    })
    .sort((a, b) => (String(a.date) < String(b.date) ? 1 : -1));

  return (
    <Screen>
      <AppHeader subtitle="Cardio & Steps" back />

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
            No cardio logged this week. Add entries from the Daily Check in page.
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

        <MutedText style={{ marginTop: 14 }}>
          Resets each Monday at 00:01. Log cardio via{" "}
          <Link href="/check-in" style={{ color: colors.accent }}>
            Daily Check in
          </Link>
          .
        </MutedText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
});

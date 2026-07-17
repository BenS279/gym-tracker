import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { Screen } from "../../src/components/Screen";
import {
  fetchWorkoutSession,
  weightLabel,
  type WorkoutSessionPayload,
} from "../../src/lib/workout";
import { useColors } from "../../src/theme/ThemeContext";
import { useUnits } from "../../src/theme/UnitsContext";

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${seconds}s`;
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function titleCase(value: string): string {
  return value
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export default function WorkoutLogScreen() {
  const colors = useColors();
  const { weightUnit: preferredWeightUnit } = useUnits();
  const { sessionId: sessionIdParam } = useLocalSearchParams<{ sessionId: string }>();
  const sessionId = Number(sessionIdParam);

  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<WorkoutSessionPayload | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!Number.isFinite(sessionId) || sessionId <= 0) {
      setError("Invalid workout session.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await fetchWorkoutSession(sessionId);
      setPayload(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load workout.");
      setPayload(null);
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const unit = payload?.weightUnit ?? preferredWeightUnit;

  const stats = useMemo(() => {
    if (!payload) return { volume: 0, sets: 0 };
    let volume = 0;
    let sets = 0;
    for (const ex of payload.exercises) {
      for (const set of ex.sets) {
        if (!set.completed || set.reps == null) continue;
        sets += 1;
        const weight = set.weightDisplay ?? set.weightKg;
        if (weight == null) continue;
        volume += Number(weight) * set.reps;
      }
    }
    return { volume, sets };
  }, [payload]);

  return (
    <Screen scroll={false} contentStyle={styles.screenContent}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Workout log</Text>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
      ) : error ? (
        <Card>
          <MutedText error>{error}</MutedText>
        </Card>
      ) : payload ? (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Card style={styles.summaryCard}>
            <Text style={[styles.summaryTitle, { color: colors.text }]}>
              {payload.session.dayName}
            </Text>
            <MutedText>{payload.session.programName}</MutedText>
            <MutedText style={{ marginTop: 4 }}>
              {formatWhen(payload.session.startedAt)}
            </MutedText>
            <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {formatDuration(payload.session.elapsedSeconds)}
                </Text>
                <MutedText style={styles.statLabel}>Duration</MutedText>
              </View>
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {Math.round(stats.volume).toLocaleString()} {weightLabel(unit)}
                </Text>
                <MutedText style={styles.statLabel}>Volume</MutedText>
              </View>
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.text }]}>{stats.sets}</Text>
                <MutedText style={styles.statLabel}>Sets</MutedText>
              </View>
            </View>
            {payload.session.sessionNotes?.trim() ? (
              <View style={[styles.notesBlock, { borderTopColor: colors.border }]}>
                <MutedText style={styles.notesLabel}>Session notes</MutedText>
                <Text style={{ color: colors.text }}>{payload.session.sessionNotes}</Text>
              </View>
            ) : null}
          </Card>

          {payload.exercises.map((ex, idx) => {
            const completedSets = ex.sets.filter((s) => s.completed);
            return (
              <Card key={ex.id} style={styles.exerciseCard}>
                <View style={styles.exerciseHeader}>
                  <View style={[styles.exerciseIndex, { backgroundColor: `${colors.accent}18` }]}>
                    <Text style={[styles.exerciseIndexText, { color: colors.accent }]}>
                      {idx + 1}
                    </Text>
                  </View>
                  <View style={styles.exerciseHeaderText}>
                    <Text style={[styles.exerciseName, { color: colors.text }]}>
                      {ex.exerciseName}
                    </Text>
                    <MutedText>{titleCase(ex.muscleGroup)}</MutedText>
                  </View>
                </View>
                {ex.notes?.trim() ? (
                  <Text style={[styles.exerciseNotes, { color: colors.muted }]}>{ex.notes}</Text>
                ) : null}

                {completedSets.length === 0 ? (
                  <MutedText>No completed sets logged.</MutedText>
                ) : (
                  <>
                    <View style={[styles.tableHeader, { borderBottomColor: colors.border }]}>
                      <Text style={[styles.tableHeadCell, styles.colSet, { color: colors.muted }]}>
                        Set
                      </Text>
                      <Text
                        style={[styles.tableHeadCell, styles.colWeight, { color: colors.muted }]}
                      >
                        {weightLabel(unit)}
                      </Text>
                      <Text style={[styles.tableHeadCell, styles.colReps, { color: colors.muted }]}>
                        Reps
                      </Text>
                      <Text style={[styles.tableHeadCell, styles.colNotes, { color: colors.muted }]}>
                        Notes
                      </Text>
                    </View>
                    {completedSets.map((set) => (
                      <View key={set.id} style={styles.tableRow}>
                        <Text style={[styles.colSet, styles.cellText, { color: colors.muted }]}>
                          {set.setNumber}
                        </Text>
                        <Text style={[styles.colWeight, styles.cellText, { color: colors.text }]}>
                          {set.weightDisplay != null ? set.weightDisplay : "—"}
                        </Text>
                        <Text style={[styles.colReps, styles.cellText, { color: colors.text }]}>
                          {set.reps ?? "—"}
                        </Text>
                        <Text
                          style={[styles.colNotes, styles.cellText, { color: colors.text }]}
                          numberOfLines={2}
                        >
                          {set.notes?.trim() || "—"}
                        </Text>
                      </View>
                    ))}
                  </>
                )}
              </Card>
            );
          })}
        </ScrollView>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: { gap: 0, paddingHorizontal: 0, paddingTop: 0 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
    gap: 8,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
  },
  headerSpacer: { width: 26 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24, gap: 14 },
  summaryCard: { gap: 8, padding: 16 },
  summaryTitle: { fontSize: 20, fontWeight: "800" },
  statsRow: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    marginTop: 8,
    alignItems: "stretch",
  },
  statItem: { flex: 1, alignItems: "center", gap: 4 },
  statValue: { fontSize: 15, fontWeight: "800" },
  statLabel: { fontSize: 11 },
  statDivider: { width: 1, marginVertical: 4 },
  notesBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    marginTop: 4,
    gap: 4,
  },
  notesLabel: { fontSize: 11, fontWeight: "600", textTransform: "uppercase" },
  exerciseCard: { padding: 14, gap: 10 },
  exerciseHeader: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  exerciseIndex: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  exerciseIndexText: { fontSize: 14, fontWeight: "800" },
  exerciseHeaderText: { flex: 1, gap: 2 },
  exerciseName: { fontSize: 16, fontWeight: "700" },
  exerciseNotes: { fontSize: 13, lineHeight: 18 },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  tableHeadCell: { fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  colSet: { width: 28, flexShrink: 0 },
  colWeight: { flex: 0.9, minWidth: 0 },
  colReps: { flex: 0.7, minWidth: 0 },
  colNotes: { flex: 1.4, minWidth: 0 },
  cellText: { fontSize: 14, fontWeight: "600" },
});

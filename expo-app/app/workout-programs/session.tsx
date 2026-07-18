import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { Screen } from "../../src/components/Screen";
import { ExitWorkoutModal } from "../../src/components/workout/ExitWorkoutModal";
import { ReplaceExerciseModal } from "../../src/components/workout/ReplaceExerciseModal";
import {
  abandonWorkout,
  completeWorkout,
  fetchActiveSession,
  fetchPreviousSessionSummary,
  lastSetPlaceholder,
  patchExerciseNotes,
  patchSetLog,
  patchSetNotes,
  replaceSessionExercise,
  saveSessionElapsed,
  weightLabel,
  type Exercise,
  type SessionExercise,
  type WorkoutSessionPayload,
} from "../../src/lib/workout";
import { canManageWorkoutPlans } from "../../src/lib/coachingAccess";
import { useAuth } from "../../src/theme/AuthContext";
import { markAdvanceAfterCompletedWorkout } from "../../src/lib/workoutPlanDaySelection";
import {
  buildWorkoutFinishSummary,
  stashWorkoutFinishSummary,
} from "../../src/lib/workoutFinishSummary";
import { kgToLiftDisplay } from "../../src/lib/units";
import { useColors } from "../../src/theme/ThemeContext";
import { useUnits } from "../../src/theme/UnitsContext";

function formatElapsedHeader(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatDurationStat(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${seconds}s`;
}

function formatRest(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`;
}

function formatSessionDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${date} · ${time}`;
}

function titleCase(value: string): string {
  return value
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/** Faint placeholder for previous-lift hints — visible but clearly not entered text. */
function ghostPlaceholderColor(muted: string): string {
  if (/^#[0-9a-fA-F]{6}$/.test(muted)) return `${muted}40`;
  return muted;
}

function computeStats(payload: WorkoutSessionPayload) {
  let volume = 0;
  let prs = 0;

  for (const ex of payload.exercises) {
    for (const set of ex.sets) {
      if (!set.completed || set.reps == null) continue;
      const weight = set.weightDisplay ?? set.weightKg;
      if (weight == null) continue;

      volume += Number(weight) * set.reps;

      const last = ex.lastTime.find((l) => l.setNumber === set.setNumber);
      if (!last) {
        prs += 1;
        continue;
      }
      const lastWeight =
        last.weightKg != null
          ? kgToLiftDisplay(last.weightKg, payload.weightUnit)
          : null;
      const beatWeight = lastWeight == null || Number(weight) > lastWeight;
      const beatReps = last.reps == null || set.reps > last.reps;
      if (beatWeight || (Number(weight) === lastWeight && beatReps)) {
        prs += 1;
      }
    }
  }

  return { volume, prs };
}

export default function WorkoutSessionScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const plansEditable = canManageWorkoutPlans(user);
  const { weightUnit: preferredWeightUnit } = useUnits();
  const { sessionId: sessionIdParam } = useLocalSearchParams<{ sessionId: string }>();
  const sessionId = Number(sessionIdParam);

  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<WorkoutSessionPayload | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [restLeft, setRestLeft] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [exitAction, setExitAction] = useState<"complete" | "pause" | "delete" | null>(null);
  const [exitError, setExitError] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);
  const [draftWeights, setDraftWeights] = useState<Record<number, string>>({});
  const [draftReps, setDraftReps] = useState<Record<number, string>>({});
  const [draftNotes, setDraftNotes] = useState<Record<number, string>>({});
  const [draftSetNotes, setDraftSetNotes] = useState<Record<number, string>>({});
  const [draftSessionNotes, setDraftSessionNotes] = useState("");
  const [savingSetId, setSavingSetId] = useState<number | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<SessionExercise | null>(null);
  const [replaceBusy, setReplaceBusy] = useState(false);
  const [replaceError, setReplaceError] = useState("");
  const elapsedRef = useRef(0);
  const elapsedBaseRef = useRef(0);
  const elapsedAnchorRef = useRef(Date.now());
  const restEndsAtRef = useRef<number | null>(null);
  const togglingSetRef = useRef<Set<number>>(new Set());

  const syncElapsedFromClock = useCallback(() => {
    const next =
      elapsedBaseRef.current +
      Math.floor((Date.now() - elapsedAnchorRef.current) / 1000);
    elapsedRef.current = next;
    setElapsed(next);
  }, []);

  const syncRestFromClock = useCallback(() => {
    const endAt = restEndsAtRef.current;
    if (endAt == null) return;
    const next = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    setRestLeft(next);
    if (next <= 0) {
      restEndsAtRef.current = null;
    }
  }, []);

  const startRestTimer = useCallback((seconds: number) => {
    restEndsAtRef.current = Date.now() + seconds * 1000;
    setRestLeft(seconds);
  }, []);

  const hydrateFromSession = useCallback((data: WorkoutSessionPayload) => {
    setPayload(data);
    elapsedBaseRef.current = data.session.elapsedSeconds;
    elapsedAnchorRef.current = Date.now();
    elapsedRef.current = data.session.elapsedSeconds;
    setElapsed(data.session.elapsedSeconds);
    setDraftSessionNotes(data.session.sessionNotes ?? "");

    const w: Record<number, string> = {};
    const r: Record<number, string> = {};
    const n: Record<number, string> = {};
    const sn: Record<number, string> = {};
    data.exercises.forEach((ex) => {
      n[ex.id] = ex.notes ?? "";
      ex.sets.forEach((s) => {
        if (s.weightDisplay != null) w[s.id] = String(s.weightDisplay);
        if (s.reps != null) r[s.id] = String(s.reps);
        if (s.notes?.trim()) sn[s.id] = s.notes;
      });
    });
    setDraftWeights(w);
    setDraftReps(r);
    setDraftNotes(n);
    setDraftSetNotes(sn);
  }, []);

  const load = useCallback(
    async (options?: { showSpinner?: boolean }) => {
      const showSpinner = options?.showSpinner !== false;
      if (showSpinner) setLoading(true);
      try {
        const data = await fetchActiveSession();
        if (!data || data.session.id !== sessionId) {
          Alert.alert("Session ended", "This workout is no longer active.", [
            { text: "OK", onPress: () => router.back() },
          ]);
          return;
        }
        hydrateFromSession(data);
      } catch (err) {
        Alert.alert("Error", err instanceof Error ? err.message : "Could not load session.");
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [sessionId, hydrateFromSession]
  );

  useFocusEffect(
    useCallback(() => {
      if (payload) return;
      void load({ showSpinner: true });
    }, [load, payload])
  );

  useEffect(() => {
    const tick = () => {
      syncElapsedFromClock();
      syncRestFromClock();
    };
    tick();
    const interval = setInterval(tick, 1000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        tick();
      }
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [syncElapsedFromClock, syncRestFromClock]);

  const unit = payload?.weightUnit ?? preferredWeightUnit;
  const ghostPhColor = ghostPlaceholderColor(colors.muted);

  const muscleSummary = useMemo(() => {
    if (!payload) return "";
    const groups = [...new Set(payload.exercises.map((e) => e.muscleGroup))];
    return groups.map(titleCase).join(", ");
  }, [payload]);

  const stats = useMemo(
    () => (payload ? computeStats(payload) : { volume: 0, prs: 0 }),
    [payload]
  );

  const toggleSet = async (ex: SessionExercise, setLogId: number, completed: boolean) => {
    if (!payload || togglingSetRef.current.has(setLogId)) return;
    const repsStr = draftReps[setLogId] ?? "";
    const weightStr = draftWeights[setLogId] ?? "";
    const notesStr = draftSetNotes[setLogId] ?? "";
    if (completed && !repsStr.trim()) {
      Alert.alert("Enter reps", "Add reps before marking the set complete.");
      return;
    }

    const weightNum = weightStr.trim() ? Number(weightStr) : null;
    const repsNum = repsStr.trim() ? Number(repsStr) : null;
    const previousPayload = payload;

    togglingSetRef.current.add(setLogId);
    setSavingSetId(setLogId);

    setPayload((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((e) =>
          e.id !== ex.id
            ? e
            : {
                ...e,
                sets: e.sets.map((s) =>
                  s.id !== setLogId
                    ? s
                    : {
                        ...s,
                        completed,
                        completedAt: completed ? new Date().toISOString() : null,
                        weightDisplay: weightNum,
                        reps: repsNum,
                        notes: notesStr || null,
                      }
                ),
              }
        ),
      };
    });

    try {
      if (completed) {
        await patchSetNotes({
          sessionId: payload.session.id,
          setLogId,
          notes: notesStr,
          elapsedSeconds: elapsedRef.current,
        }).catch(() => {});
      }

      await patchSetLog({
        sessionId: payload.session.id,
        setLogId,
        weight: weightNum,
        reps: repsNum,
        completed,
        elapsedSeconds: elapsedRef.current,
      });
      if (completed) {
        startRestTimer(ex.restSeconds || 90);
      }
    } catch (err) {
      setPayload(previousPayload);
      Alert.alert("Save failed", err instanceof Error ? err.message : "Could not save set.");
    } finally {
      togglingSetRef.current.delete(setLogId);
      setSavingSetId(null);
    }
  };

  const saveNotes = async (exerciseId: number) => {
    if (!payload) return;
    try {
      await patchExerciseNotes({
        sessionId: payload.session.id,
        sessionExerciseId: exerciseId,
        notes: draftNotes[exerciseId] ?? "",
        elapsedSeconds: elapsedRef.current,
      });
    } catch {
      /* silent */
    }
  };

  const saveSetNotes = async (setLogId: number) => {
    if (!payload || togglingSetRef.current.has(setLogId)) return;
    const set = payload.exercises.flatMap((e) => e.sets).find((s) => s.id === setLogId);
    if (set?.completed) return;
    try {
      await patchSetNotes({
        sessionId: payload.session.id,
        setLogId,
        notes: draftSetNotes[setLogId] ?? "",
        elapsedSeconds: elapsedRef.current,
      });
    } catch {
      /* silent */
    }
  };

  const closeReplaceModal = () => {
    if (replaceBusy) return;
    setReplaceTarget(null);
    setReplaceError("");
  };

  const handleReplaceConfirm = async (exercise: Exercise, scope: "session" | "plan") => {
    if (!payload || !replaceTarget) return;
    setReplaceBusy(true);
    setReplaceError("");
    try {
      const updated = await replaceSessionExercise({
        sessionId: payload.session.id,
        sessionExerciseId: replaceTarget.id,
        newExerciseId: exercise.id,
        scope,
      });
      hydrateFromSession(updated);
      setReplaceTarget(null);
    } catch (err) {
      setReplaceError(err instanceof Error ? err.message : "Could not replace exercise.");
    } finally {
      setReplaceBusy(false);
    }
  };

  const closeExitModal = () => {
    if (exitAction) return;
    setExitModalOpen(false);
    setExitError("");
  };

  const openExitModal = () => {
    setExitError("");
    setExitModalOpen(true);
  };

  const finishAndCelebrate = async () => {
    if (!payload) return;
    const previousMeta = await fetchPreviousSessionSummary(payload.session.programDayId).catch(
      () => null
    );
    const summary = buildWorkoutFinishSummary(payload, elapsedRef.current, previousMeta);
    await completeWorkout({
      sessionId: payload.session.id,
      elapsedSeconds: elapsedRef.current,
      sessionNotes: draftSessionNotes.trim() || undefined,
    });
    await stashWorkoutFinishSummary(payload.session.id, summary);
    await markAdvanceAfterCompletedWorkout(payload.session.programDayId);
    router.replace({
      pathname: "/workout-programs/summary",
      params: { sessionId: String(payload.session.id) },
    });
  };

  const handleFinish = async () => {
    if (!payload) return;
    setFinishing(true);
    try {
      await finishAndCelebrate();
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Could not finish.");
    } finally {
      setFinishing(false);
    }
  };

  const handleExitComplete = async () => {
    if (!payload) return;
    setExitAction("complete");
    setExitError("");
    try {
      await finishAndCelebrate();
      setExitModalOpen(false);
    } catch (err) {
      setExitError(err instanceof Error ? err.message : "Could not complete workout.");
    } finally {
      setExitAction(null);
    }
  };

  const handleExitPause = async () => {
    if (!payload) return;
    setExitAction("pause");
    setExitError("");
    try {
      await saveSessionElapsed(payload.session.id, elapsedRef.current);
      setExitModalOpen(false);
      router.back();
    } catch (err) {
      setExitError(err instanceof Error ? err.message : "Could not save progress.");
    } finally {
      setExitAction(null);
    }
  };

  const handleExitDelete = async () => {
    if (!payload) return;
    setExitAction("delete");
    setExitError("");
    try {
      await abandonWorkout(payload.session.id, elapsedRef.current);
      setExitModalOpen(false);
      router.back();
    } catch (err) {
      setExitError(err instanceof Error ? err.message : "Could not delete workout.");
    } finally {
      setExitAction(null);
    }
  };

  return (
    <Screen scroll={false} contentStyle={styles.screenContent}>
      <View style={styles.header}>
        <Pressable onPress={openExitModal} hitSlop={12} accessibilityLabel="Leave workout">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Workout</Text>
        <View style={styles.headerActions}>
          <View style={[styles.timerChip, { backgroundColor: colors.pillBg, borderColor: colors.border }]}>
            <Ionicons name="stopwatch-outline" size={16} color={colors.accent} />
            <Text style={[styles.timerChipText, { color: colors.text }]}>
              {formatElapsedHeader(elapsed)}
            </Text>
          </View>
          <Pressable onPress={openExitModal} hitSlop={10} accessibilityLabel="Workout options">
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {restLeft > 0 ? (
        <View style={[styles.restBanner, { backgroundColor: colors.accent }]}>
          <Text style={styles.restBannerText}>Rest {formatRest(restLeft)}</Text>
        </View>
      ) : null}

      {loading || !payload ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <Card style={styles.summaryCard}>
              <View style={styles.summaryTop}>
                <View style={[styles.summaryIcon, { backgroundColor: `${colors.accent}22` }]}>
                  <Ionicons name="barbell" size={22} color={colors.accent} />
                </View>
                <View style={styles.summaryText}>
                  <Text style={[styles.summaryTitle, { color: colors.text }]}>
                    {payload.session.dayName}
                  </Text>
                  {muscleSummary ? (
                    <MutedText style={styles.summarySubtitle}>{muscleSummary}</MutedText>
                  ) : null}
                  <View style={styles.dateRow}>
                    <Ionicons name="calendar-outline" size={13} color={colors.muted} />
                    <MutedText>{formatSessionDate(payload.session.startedAt)}</MutedText>
                  </View>
                </View>
                <Pressable
                  onPress={() => setEditingNotes((v) => !v)}
                  style={[styles.editPill, { backgroundColor: `${colors.accent}18` }]}
                >
                  <Text style={[styles.editPillText, { color: colors.accent }]}>Edit</Text>
                </Pressable>
              </View>

              {editingNotes ? (
                <TextInput
                  style={[
                    styles.sessionNotesInput,
                    { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
                  ]}
                  value={draftSessionNotes}
                  onChangeText={setDraftSessionNotes}
                  placeholder="Session notes…"
                  placeholderTextColor={colors.muted}
                  multiline
                />
              ) : null}

              <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
                <View style={styles.statItem}>
                  <Ionicons name="time-outline" size={16} color={colors.accent} />
                  <Text style={[styles.statValue, { color: colors.text }]}>
                    {formatDurationStat(elapsed)}
                  </Text>
                  <MutedText style={styles.statLabel}>Duration</MutedText>
                </View>
                <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                <View style={styles.statItem}>
                  <Ionicons name="barbell-outline" size={16} color={colors.accent} />
                  <Text style={[styles.statValue, { color: colors.text }]}>
                    {Math.round(stats.volume).toLocaleString()} {weightLabel(unit)}
                  </Text>
                  <MutedText style={styles.statLabel}>Volume</MutedText>
                </View>
                <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                <View style={styles.statItem}>
                  <Ionicons name="trophy-outline" size={16} color={colors.accent} />
                  <Text style={[styles.statValue, { color: colors.text }]}>{stats.prs}</Text>
                  <MutedText style={styles.statLabel}>PRs</MutedText>
                </View>
              </View>
            </Card>

            {payload.exercises.map((ex, idx) => (
              <Card key={ex.id} style={styles.exerciseCard}>
                <View style={styles.exerciseHeader}>
                  <View style={[styles.exerciseIndex, { backgroundColor: `${colors.accent}18` }]}>
                    <Text style={[styles.exerciseIndexText, { color: colors.accent }]}>{idx + 1}</Text>
                  </View>
                  <View style={styles.exerciseHeaderText}>
                    <Text style={[styles.exerciseName, { color: colors.text }]}>{ex.exerciseName}</Text>
                    <MutedText>
                      {ex.sets.length} set{ex.sets.length === 1 ? "" : "s"} · {titleCase(ex.muscleGroup)}
                      {ex.repMin != null ? ` · ${ex.repMin}–${ex.repMax} reps` : ""}
                    </MutedText>
                  </View>
                  {plansEditable ? (
                    <Pressable
                      onPress={() => {
                        setReplaceError("");
                        setReplaceTarget(ex);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Replace exercise, ${ex.exerciseName}`}
                      style={({ pressed }) => [
                        styles.replacePill,
                        {
                          backgroundColor: pressed ? colors.ghostBg : colors.pillBg,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.replacePillText, { color: colors.muted }]} numberOfLines={2}>
                        Replace exercise
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <TextInput
                  style={[
                    styles.exerciseNotesInput,
                    { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
                  ]}
                  value={draftNotes[ex.id] ?? ""}
                  onChangeText={(t) => setDraftNotes((prev) => ({ ...prev, [ex.id]: t }))}
                  onBlur={() => saveNotes(ex.id)}
                  placeholder="Notes (optional)"
                  placeholderTextColor={colors.muted}
                  multiline
                />

                <View style={[styles.tableHeader, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.tableHeadCell, styles.colSet, { color: colors.muted }]}>Set</Text>
                  <Text style={[styles.tableHeadCell, styles.colWeight, { color: colors.muted }]}>
                    {weightLabel(unit)}
                  </Text>
                  <Text style={[styles.tableHeadCell, styles.colReps, { color: colors.muted }]}>Reps</Text>
                  <Text style={[styles.tableHeadCell, styles.colNotes, { color: colors.muted }]}>Notes</Text>
                  <Text style={[styles.tableHeadCell, styles.colDone, { color: colors.muted }]}>Done</Text>
                </View>

                {ex.sets.map((set) => {
                  const lastPh = lastSetPlaceholder(ex.lastTime, set.setNumber, unit);
                  const isSaving = savingSetId === set.id;
                  const locked = set.completed && !isSaving;
                  const lockedInputStyle = locked
                    ? { backgroundColor: colors.pillBg, opacity: 0.92 }
                    : null;
                  return (
                  <View
                    key={set.id}
                    style={[
                      styles.tableRow,
                      set.completed && { backgroundColor: `${colors.accent}0d` },
                    ]}
                  >
                    <View style={[styles.colSet, styles.setNumberCell]}>
                      <Text style={[styles.setNumberText, { color: colors.muted }]}>
                        {set.setNumber}
                      </Text>
                    </View>

                    <TextInput
                      style={[
                        styles.cellInput,
                        styles.colWeight,
                        {
                          color: colors.text,
                          borderColor: colors.border,
                          backgroundColor: colors.inputBg,
                        },
                        lockedInputStyle,
                      ]}
                      keyboardType="decimal-pad"
                      editable={!locked}
                      value={draftWeights[set.id] ?? ""}
                      onChangeText={(t) => setDraftWeights((prev) => ({ ...prev, [set.id]: t }))}
                      placeholder={locked ? "" : (lastPh.weight ?? "")}
                      placeholderTextColor={ghostPhColor}
                    />

                    <TextInput
                      style={[
                        styles.cellInput,
                        styles.colReps,
                        {
                          color: colors.text,
                          borderColor: colors.border,
                          backgroundColor: colors.inputBg,
                        },
                        lockedInputStyle,
                      ]}
                      keyboardType="number-pad"
                      editable={!locked}
                      value={draftReps[set.id] ?? ""}
                      onChangeText={(t) => setDraftReps((prev) => ({ ...prev, [set.id]: t }))}
                      placeholder={locked ? "" : (lastPh.reps ?? "")}
                      placeholderTextColor={ghostPhColor}
                    />

                    <TextInput
                      style={[
                        styles.setNotesInput,
                        styles.colNotes,
                        {
                          color: colors.text,
                          borderColor: colors.border,
                          backgroundColor: colors.inputBg,
                        },
                        lockedInputStyle,
                      ]}
                      editable={!locked}
                      value={draftSetNotes[set.id] ?? ""}
                      onChangeText={(t) => setDraftSetNotes((prev) => ({ ...prev, [set.id]: t }))}
                      onBlur={() => {
                        if (togglingSetRef.current.has(set.id)) return;
                        void saveSetNotes(set.id);
                      }}
                      placeholder={locked ? "" : (lastPh.notes ?? "")}
                      placeholderTextColor={ghostPhColor}
                    />

                    <Pressable
                      onPress={() => toggleSet(ex, set.id, !set.completed)}
                      disabled={isSaving}
                      style={[
                        styles.colDone,
                        styles.completeBtn,
                        {
                          borderColor: set.completed ? colors.accent : colors.border,
                          backgroundColor: set.completed ? colors.accent : colors.inputBg,
                          opacity: isSaving ? 0.6 : 1,
                        },
                      ]}
                      accessibilityLabel={set.completed ? "Mark incomplete" : "Mark complete"}
                    >
                      {isSaving ? (
                        <ActivityIndicator
                          size="small"
                          color={set.completed ? "#fff" : colors.muted}
                        />
                      ) : (
                        <Ionicons
                          name="checkmark"
                          size={20}
                          color={set.completed ? "#fff" : colors.muted}
                          style={set.completed ? undefined : { opacity: 0.45 }}
                        />
                      )}
                    </Pressable>
                  </View>
                  );
                })}
              </Card>
            ))}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.bg }]}>
            <Pressable
              onPress={handleFinish}
              disabled={finishing}
              style={({ pressed }) => [
                styles.finishButton,
                {
                  backgroundColor: pressed ? colors.buttonBgActive : colors.accent,
                  opacity: finishing ? 0.7 : 1,
                },
              ]}
            >
              {finishing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={22} color="#fff" />
                  <Text style={styles.finishButtonText}>Finish Workout</Text>
                </>
              )}
            </Pressable>
          </View>
        </>
      )}
      <ExitWorkoutModal
        visible={exitModalOpen}
        busyAction={exitAction}
        error={exitError}
        onComplete={handleExitComplete}
        onPause={handleExitPause}
        onDelete={handleExitDelete}
        onCancel={closeExitModal}
      />
      <ReplaceExerciseModal
        visible={replaceTarget != null}
        currentExerciseName={replaceTarget?.exerciseName ?? ""}
        busy={replaceBusy}
        error={replaceError}
        onConfirm={handleReplaceConfirm}
        onCancel={closeReplaceModal}
      />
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
    marginRight: -28,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  timerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  timerChipText: { fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] },
  restBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  restBannerText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 120, gap: 14 },
  summaryCard: { gap: 14, padding: 16 },
  summaryTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  summaryIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryText: { flex: 1, gap: 2 },
  summaryTitle: { fontSize: 20, fontWeight: "800" },
  summarySubtitle: { fontSize: 14 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  editPill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editPillText: { fontSize: 13, fontWeight: "700" },
  sessionNotesInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    minHeight: 56,
    fontSize: 16,
    textAlignVertical: "top",
  },
  statsRow: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 14,
    alignItems: "stretch",
  },
  statItem: { flex: 1, alignItems: "center", gap: 4 },
  statValue: { fontSize: 15, fontWeight: "800" },
  statLabel: { fontSize: 11 },
  statDivider: { width: 1, marginVertical: 4 },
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
  replacePill: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexShrink: 0,
    alignSelf: "flex-start",
    maxWidth: 88,
  },
  replacePillText: { fontSize: 10, fontWeight: "700", textAlign: "center", lineHeight: 13 },
  exerciseNotesInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 16,
    minHeight: 40,
    textAlignVertical: "top",
  },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  tableHeadCell: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.3 },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  colSet: { width: 28, flexShrink: 0 },
  colWeight: { flex: 1, minWidth: 0, maxWidth: 112 },
  colReps: { flex: 1, minWidth: 0, maxWidth: 96 },
  colNotes: { flex: 1, minWidth: 0 },
  colDone: { width: 40, flexShrink: 0, alignItems: "center" },
  setNumberCell: {
    alignItems: "center",
    justifyContent: "center",
  },
  setNumberText: {
    fontSize: 14,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  completeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  cellInput: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    minHeight: 40,
  },
  setNotesInput: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 16,
    minHeight: 40,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  finishButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 16,
    minHeight: 54,
  },
  finishButtonText: { color: "#fff", fontSize: 17, fontWeight: "700" },
});

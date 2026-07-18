import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { AppHeader } from "../../src/components/AppHeader";
import { ApiError } from "../../src/api/client";
import { Card } from "../../src/components/Card";
import { GhostButton } from "../../src/components/GhostButton";
import { MutedText } from "../../src/components/MutedText";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { Screen } from "../../src/components/Screen";
import {
  fetchActiveSession,
  fetchProgram,
  fetchPrograms,
  setActiveProgram,
  startWorkout,
  type ProgramDayDetail,
  type ProgramDaySummary,
  type ProgramSummary,
  type WorkoutSessionPayload,
} from "../../src/lib/workout";
import { displayProgramRepRange } from "../../src/lib/workoutProgramEditor";
import { resolveWorkoutEditorProgramId } from "../../src/lib/workoutNavigation";
import {
  consumeAdvanceAfterCompletedWorkout,
  resolveAutoSelectedDayId,
} from "../../src/lib/workoutPlanDaySelection";
import { useColors } from "../../src/theme/ThemeContext";
import { useAuth } from "../../src/theme/AuthContext";
import { canManageWorkoutPlans } from "../../src/lib/coachingAccess";
import { CoachManagedPlansBanner } from "../../src/components/CoachManagedPlansBanner";

export default function WorkoutPlanScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const plansEditable = canManageWorkoutPlans(user);
  const { width: windowWidth } = useWindowDimensions();
  const { programId: programIdParam } = useLocalSearchParams<{ programId: string }>();
  const programId = Number(programIdParam);

  const [loading, setLoading] = useState(true);
  const [program, setProgram] = useState<ProgramSummary | null>(null);
  const [days, setDays] = useState<ProgramDaySummary[]>([]);
  const [selectedDayId, setSelectedDayId] = useState<number | null>(null);
  const [dayDetail, setDayDetail] = useState<ProgramDayDetail | null>(null);
  const [starting, setStarting] = useState(false);
  const [openingEditor, setOpeningEditor] = useState(false);
  const [activeSession, setActiveSession] = useState<WorkoutSessionPayload | null>(null);
  const [hint, setHint] = useState("");

  const selectedDay = useMemo(
    () => days.find((d) => d.id === selectedDayId) ?? null,
    [days, selectedDayId]
  );

  const pausedForSelectedDay = useMemo(
    () =>
      activeSession?.session != null &&
      selectedDayId != null &&
      activeSession.session.programDayId === selectedDayId,
    [activeSession, selectedDayId]
  );

  const applyDaySelection = useCallback(
    async (dayList: ProgramDaySummary[], session: WorkoutSessionPayload | null) => {
      const advanceFromDayId = await consumeAdvanceAfterCompletedWorkout();
      const autoSelectedId = resolveAutoSelectedDayId(dayList, {
        preferNextAfterDayId: advanceFromDayId,
        activeSessionDayId: session?.session?.programDayId ?? null,
      });

      setSelectedDayId((prev) => {
        if (autoSelectedId != null) return autoSelectedId;
        if (prev != null && dayList.some((day) => day.id === prev)) return prev;
        return dayList[0]?.id ?? null;
      });
    },
    []
  );

  const loadProgram = useCallback(async () => {
    if (!Number.isFinite(programId)) return;
    setLoading(true);
    try {
      const [data, session] = await Promise.all([
        fetchProgram(programId),
        fetchActiveSession().catch(() => null),
      ]);
      setProgram(data.program);
      const dayList = data.days ?? [];
      setDays(dayList);
      setActiveSession(session);
      await applyDaySelection(dayList, session);
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load program.");
    } finally {
      setLoading(false);
    }
  }, [programId, applyDaySelection]);

  const loadDay = useCallback(
    async (dayId: number) => {
      try {
        const data = await fetchProgram(programId, dayId);
        setDayDetail(data.day ?? null);
        setHint("");
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          await loadProgram();
          return;
        }
        setHint(err instanceof Error ? err.message : "Could not load day.");
      }
    },
    [programId, loadProgram]
  );

  useFocusEffect(
    useCallback(() => {
      void loadProgram();
    }, [loadProgram])
  );

  useFocusEffect(
    useCallback(() => {
      if (selectedDayId != null && days.some((d) => d.id === selectedDayId)) {
        void loadDay(selectedDayId);
      }
    }, [selectedDayId, loadDay, days])
  );

  const handleSetActive = async () => {
    try {
      await setActiveProgram(programId);
      setProgram((p) => (p ? { ...p, isActive: true } : p));
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Could not set active.");
    }
  };

  const handleManagePrograms = () => {
    router.push("/workout-program-editor");
  };

  const handleEditWorkouts = async () => {
    setOpeningEditor(true);
    setHint("");
    try {
      const programs = await fetchPrograms();
      const targetId = resolveWorkoutEditorProgramId(programs, { currentProgramId: programId });

      if (targetId == null) {
        router.push("/workout-program-editor");
        return;
      }

      router.push({
        pathname: "/workout-program-editor",
        params: { programId: String(targetId) },
      });
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Could not open editor.");
    } finally {
      setOpeningEditor(false);
    }
  };

  const goToSession = (sessionId: number) => {
    router.push({
      pathname: "/workout-programs/session",
      params: { sessionId: String(sessionId) },
    });
  };

  const handleStart = async () => {
    if (!selectedDayId || selectedDay?.dayType === "rest") return;

    if (pausedForSelectedDay && activeSession?.session) {
      goToSession(activeSession.session.id);
      return;
    }

    setStarting(true);
    setHint("");
    try {
      const session = await startWorkout(selectedDayId);
      goToSession(session.session.id);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const active = await fetchActiveSession();
        if (active?.session) {
          setActiveSession(active);
          goToSession(active.session.id);
          return;
        }
      }
      setHint(err instanceof Error ? err.message : "Could not start workout.");
    } finally {
      setStarting(false);
    }
  };

  const scrollableDays = days.length > 5;
  const scrollTabWidth = Math.max(88, Math.min(120, (windowWidth - 48) / Math.min(days.length, 4)));

  const dayTabLabel = (day: ProgramDaySummary) =>
    day.name.trim() || (day.dayType === "rest" ? "Rest" : `Day ${day.sortOrder + 1}`);

  const renderDayTab = (day: ProgramDaySummary) => {
    const active = day.id === selectedDayId;
    return (
      <Pressable
        key={day.id}
        onPress={() => setSelectedDayId(day.id)}
        style={[
          styles.dayTab,
          scrollableDays
            ? [styles.dayTabScroll, { width: scrollTabWidth }]
            : styles.dayTabFlex,
          {
            borderColor: active ? colors.buttonBg : colors.border,
            backgroundColor: active ? colors.buttonBg : colors.panel,
          },
        ]}
      >
        <Text
          style={[
            styles.dayTabText,
            { color: active ? colors.buttonText : colors.text },
          ]}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {dayTabLabel(day)}
        </Text>
      </Pressable>
    );
  };

  const dayStrip =
    scrollableDays && Platform.OS === "web" ? (
      <View style={[styles.dayStripHost, styles.dayStripOverflow]}>
        {days.map(renderDayTab)}
      </View>
    ) : scrollableDays ? (
      <View style={styles.dayStripHost}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.dayStripScrollView}
          contentContainerStyle={styles.dayStripScrollContent}
        >
          {days.map(renderDayTab)}
        </ScrollView>
      </View>
    ) : (
      <View style={[styles.dayStripHost, styles.dayStripRow]}>{days.map(renderDayTab)}</View>
    );

  const viewingNonDefault = program != null && !program.isActive;

  return (
    <Screen scroll={false}>
      <AppHeader subtitle={program?.name ?? "Program"} back />
      <CoachManagedPlansBanner user={user} />

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <View style={styles.body}>
          {dayStrip}

          <View style={styles.topActions}>
            {plansEditable ? (
              <>
                <GhostButton
                  title={openingEditor ? "Opening…" : "Edit workouts"}
                  onPress={handleEditWorkouts}
                  disabled={openingEditor}
                />
                <GhostButton title="Manage programs" onPress={handleManagePrograms} />
              </>
            ) : null}
            {plansEditable && viewingNonDefault ? (
              <GhostButton title="Set as default program" onPress={handleSetActive} />
            ) : null}
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {selectedDay?.dayType === "rest" ? (
              <Card>
                <Text style={[styles.restTitle, { color: colors.text }]}>Rest day</Text>
                <MutedText>Recovery is part of the plan.</MutedText>
              </Card>
            ) : dayDetail ? (
              dayDetail.exercises.length === 0 ? (
                <Card>
                  <Text style={[styles.restTitle, { color: colors.text }]}>No exercises yet</Text>
                  <MutedText>This workout day is empty. Use Edit workouts to add movements.</MutedText>
                </Card>
              ) : (
                <>
                  <MutedText style={styles.sectionLabel}>Workout</MutedText>
                  {dayDetail.exercises.map((ex, idx) => (
                    <Card key={ex.id ?? idx} style={styles.exerciseCard}>
                      <View style={styles.exerciseHead}>
                        <View style={[styles.orderBadge, { backgroundColor: colors.buttonBg }]}>
                          <Text style={[styles.orderBadgeText, { color: colors.buttonText }]}>
                            {idx + 1}
                          </Text>
                        </View>
                        <Text style={[styles.exerciseName, { color: colors.text }]}>
                          {ex.exerciseName}
                        </Text>
                      </View>
                      <View style={styles.badges}>
                        <View style={[styles.badge, { backgroundColor: colors.pillBg }]}>
                          <Text style={[styles.badgeText, { color: colors.text }]}>
                            Sets: {ex.sets.length}
                          </Text>
                        </View>
                        {ex.sets.length > 0 ? (
                          <View style={[styles.badge, { backgroundColor: colors.pillBg }]}>
                            <Text style={[styles.badgeText, { color: colors.text }]}>
                              Reps: {displayProgramRepRange(ex)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      {ex.notesTemplate ? (
                        <MutedText style={styles.templateNote}>{ex.notesTemplate}</MutedText>
                      ) : null}
                    </Card>
                  ))}
                </>
              )
            ) : (
              <MutedText>Choose a day above to preview your workout.</MutedText>
            )}
            {hint ? <MutedText error>{hint}</MutedText> : null}
          </ScrollView>

          {selectedDay?.dayType === "workout" &&
          dayDetail &&
          dayDetail.exercises.length > 0 ? (
            <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.bg }]}>
              {pausedForSelectedDay ? (
                <MutedText style={styles.resumeHint}>
                  You have a paused workout for this day. Pick up where you left off.
                </MutedText>
              ) : null}
              <PrimaryButton
                title={pausedForSelectedDay ? "Resume workout" : "Start workout"}
                onPress={handleStart}
                loading={starting}
              />
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  topActions: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  dayStripHost: {
    height: 48,
    maxHeight: 48,
    marginBottom: 12,
    flexGrow: 0,
    flexShrink: 0,
  },
  dayStripRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 8,
  },
  dayStripOverflow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 8,
    overflowX: "auto",
    overflowY: "hidden",
  } as ViewStyle,
  dayStripScrollView: {
    height: 48,
    flexGrow: 0,
    flexShrink: 0,
  },
  dayStripScrollContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 8,
    height: 48,
  },
  dayTab: {
    height: 48,
    maxHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  dayTabFlex: {
    flex: 1,
    minWidth: 0,
  },
  dayTabScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  dayTabText: {
    width: "100%",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 17,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 100, gap: 10 },
  sectionLabel: { marginBottom: 4, fontWeight: "600" },
  exerciseCard: { gap: 8 },
  exerciseHead: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  exerciseName: { flex: 1, fontSize: 16, fontWeight: "700", minWidth: 0 },
  orderBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  orderBadgeText: { fontSize: 13, fontWeight: "800" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: "600" },
  templateNote: { fontSize: 12, textTransform: "uppercase", letterSpacing: 0.3 },
  restTitle: { fontSize: 18, fontWeight: "700", marginBottom: 8 },
  footer: {
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  resumeHint: { textAlign: "center", lineHeight: 18 },
});

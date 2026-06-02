import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { Screen } from "../../src/components/Screen";
import { WorkoutProgramsPanel } from "../../src/components/workout/WorkoutProgramsPanel";
import {
  fetchActiveSession,
  fetchPrograms,
  fetchWorkoutPreferences,
  type ProgramSummary,
} from "../../src/lib/workout";
import { useColors } from "../../src/theme/ThemeContext";

export default function WorkoutProgramsHome() {
  const colors = useColors();
  const { browse } = useLocalSearchParams<{ browse?: string }>();
  const browseAll = browse === "1";

  const [loading, setLoading] = useState(true);
  const [programs, setPrograms] = useState<ProgramSummary[]>([]);
  const [activeProgram, setActiveProgram] = useState<{ id: number; name: string } | null>(null);
  const [activeSession, setActiveSession] = useState<{
    id: number;
    dayName: string;
    elapsedSeconds: number;
  } | null>(null);
  const [hint, setHint] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [progList, prefs, session] = await Promise.all([
        fetchPrograms(),
        fetchWorkoutPreferences(),
        fetchActiveSession(),
      ]);
      setPrograms(progList);
      setActiveProgram(prefs.activeProgram);
      if (session?.session) {
        setActiveSession({
          id: session.session.id,
          dayName: session.session.dayName,
          elapsedSeconds: session.session.elapsedSeconds,
        });
      } else {
        setActiveSession(null);
      }
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load workouts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    if (loading || browseAll) return;

    if (activeSession) {
      router.replace({
        pathname: "/workout-programs/session",
        params: { sessionId: String(activeSession.id) },
      });
      return;
    }

    if (activeProgram) {
      router.replace({
        pathname: "/workout-programs/plan",
        params: { programId: String(activeProgram.id) },
      });
    }
  }, [loading, browseAll, activeSession, activeProgram]);

  if (loading || (!browseAll && (activeSession || activeProgram))) {
    return (
      <Screen>
        <AppHeader subtitle="Workout Programs" back />
        <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
      </Screen>
    );
  }

  if (browseAll) {
    return (
      <Screen scroll>
        <AppHeader subtitle="My workout programs" back />
        {activeSession ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/workout-programs/session",
                params: { sessionId: String(activeSession.id) },
              })
            }
          >
            <Card style={[styles.continueCard, { borderColor: colors.accent }]}>
              <Text style={[styles.continueTitle, { color: colors.text }]}>
                Continue {activeSession.dayName}
              </Text>
              <MutedText>Workout in progress · tap to resume</MutedText>
            </Card>
          </Pressable>
        ) : null}
        <WorkoutProgramsPanel showIntro onProgramsChanged={load} />
        {hint ? <MutedText error>{hint}</MutedText> : null}
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <AppHeader subtitle="Workout Programs" back />

      {activeSession ? (
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/workout-programs/session",
              params: { sessionId: String(activeSession.id) },
            })
          }
        >
          <Card style={[styles.continueCard, { borderColor: colors.accent }]}>
            <Text style={[styles.continueTitle, { color: colors.text }]}>
              Continue {activeSession.dayName}
            </Text>
            <MutedText>Workout in progress · tap to resume</MutedText>
          </Card>
        </Pressable>
      ) : null}

      {programs.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Create your first workout plan</Text>
          <MutedText style={styles.emptyBody}>
            Build workout days, add exercises from the database, and set reps, sets, and rest. You
            can create multiple programs and pick a default later.
          </MutedText>
          <PrimaryButton
            title="Create workout plan"
            onPress={() => router.push("/workout-program-editor")}
            style={{ marginTop: 16 }}
          />
        </Card>
      ) : (
        <WorkoutProgramsPanel onProgramsChanged={load} />
      )}

      {hint ? <MutedText error>{hint}</MutedText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  continueCard: { borderWidth: 2, marginBottom: 12 },
  continueTitle: { fontSize: 17, fontWeight: "700", marginBottom: 4 },
  emptyCard: { gap: 8 },
  emptyTitle: { fontSize: 20, fontWeight: "800" },
  emptyBody: { lineHeight: 22 },
});

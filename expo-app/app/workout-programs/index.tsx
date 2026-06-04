import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text } from "react-native";
import { useFocusEffect } from "expo-router";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { Screen } from "../../src/components/Screen";
import {
  fetchActiveSession,
  fetchPrograms,
  fetchWorkoutPreferences,
} from "../../src/lib/workout";
import { useColors } from "../../src/theme/ThemeContext";
import { useAuth } from "../../src/theme/AuthContext";
import {
  canManageWorkoutPlans,
  coachedWorkoutPlanMessage,
} from "../../src/lib/coachingAccess";

export default function WorkoutProgramsHome() {
  const colors = useColors();
  const { user } = useAuth();
  const canManagePlans = canManageWorkoutPlans(user);
  const { browse } = useLocalSearchParams<{ browse?: string }>();

  const [loading, setLoading] = useState(true);
  const [hasPrograms, setHasPrograms] = useState(false);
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
      setHasPrograms(progList.length > 0);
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
    if (browse === "1" && canManagePlans) {
      router.replace("/workout-program-editor");
    }
  }, [browse, canManagePlans]);

  useEffect(() => {
    if (loading || browse === "1") return;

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
  }, [loading, browse, activeSession, activeProgram]);

  if (loading || browse === "1" || activeSession || activeProgram) {
    return (
      <Screen>
        <AppHeader subtitle="Workout Programs" back />
        <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <AppHeader subtitle="Workout Programs" back />

      {!hasPrograms ? (
        <Card style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {canManagePlans ? "Create your first workout plan" : "Workout plan coming soon"}
          </Text>
          <MutedText style={styles.emptyBody}>
            {canManagePlans
              ? "Build workout days, add exercises from the database, and set reps, sets, and rest. You can create multiple programs and pick a default later."
              : coachedWorkoutPlanMessage(user)}
          </MutedText>
          {canManagePlans ? (
            <PrimaryButton
              title="Create workout plan"
              onPress={() => router.push("/workout-program-editor")}
              style={{ marginTop: 16 }}
            />
          ) : null}
        </Card>
      ) : (
        <Card style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {canManagePlans ? "Choose a default program" : "Waiting for your coach"}
          </Text>
          <MutedText style={styles.emptyBody}>
            {canManagePlans
              ? "You have workout programs but none is set as default. Open Edit workouts to pick a default plan."
              : coachedWorkoutPlanMessage(user)}
          </MutedText>
          {canManagePlans ? (
            <PrimaryButton
              title="Edit workouts"
              onPress={() => router.push("/workout-program-editor")}
              style={{ marginTop: 16 }}
            />
          ) : null}
        </Card>
      )}

      {hint ? <MutedText error>{hint}</MutedText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyCard: { gap: 8 },
  emptyTitle: { fontSize: 20, fontWeight: "800" },
  emptyBody: { lineHeight: 22 },
});

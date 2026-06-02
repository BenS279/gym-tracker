import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { GhostButton } from "../../src/components/GhostButton";
import { MutedText } from "../../src/components/MutedText";
import { Screen } from "../../src/components/Screen";
import { SectionTitle } from "../../src/components/SectionTitle";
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
        <Card>
          <MutedText>Get started: build a program and search the exercise database when adding movements.</MutedText>
          <GhostButton
            title="Open Settings"
            onPress={() => router.push("/settings/workouts")}
            style={{ marginTop: 12 }}
          />
        </Card>
      ) : (
        <Card>
          <SectionTitle>Your programs</SectionTitle>
          {!activeProgram ? (
            <MutedText style={{ marginBottom: 8 }}>
              Set a default program in Settings → Workouts → Workout preferences.
            </MutedText>
          ) : null}
          <View style={styles.programList}>
            {programs.map((p) => (
              <Pressable
                key={p.id}
                style={[styles.programRow, { borderColor: colors.border }]}
                onPress={() =>
                  router.push({
                    pathname: "/workout-programs/plan",
                    params: { programId: String(p.id) },
                  })
                }
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.programName, { color: colors.text }]}>{p.name}</Text>
                  <MutedText>
                    {p.dayCount} day{p.dayCount === 1 ? "" : "s"}
                    {p.isActive ? " · Default" : ""}
                  </MutedText>
                </View>
                <Text style={{ color: colors.muted }}>›</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      )}

      {hint ? <MutedText error>{hint}</MutedText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  continueCard: { borderWidth: 2 },
  continueTitle: { fontSize: 17, fontWeight: "700", marginBottom: 4 },
  programList: { marginTop: 10, gap: 8 },
  programRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  programName: { fontSize: 16, fontWeight: "600" },
});

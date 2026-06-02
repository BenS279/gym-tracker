import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { deleteProgram, fetchPrograms, type ProgramSummary } from "../../lib/workout";
import { confirmAction, showAlert } from "../../lib/confirm";
import { Card } from "../Card";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SectionTitle } from "../SectionTitle";

interface WorkoutProgramsPanelProps {
  /** Show intro copy at the top (browse / manage view). */
  showIntro?: boolean;
  onProgramsChanged?: () => void;
}

export function WorkoutProgramsPanel({ showIntro, onProgramsChanged }: WorkoutProgramsPanelProps) {
  const [programs, setPrograms] = useState<ProgramSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [hint, setHint] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPrograms(await fetchPrograms());
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load programs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = (p: ProgramSummary) => {
    confirmAction("Delete program?", p.name, async () => {
      try {
        await deleteProgram(p.id);
        await load();
        onProgramsChanged?.();
      } catch (err) {
        showAlert("Error", err instanceof Error ? err.message : "Could not delete.");
      }
    });
  };

  return (
    <Card>
      {showIntro ? (
        <>
          <SectionTitle>My workout programs</SectionTitle>
          <MutedText style={styles.intro}>
            Create multiple plans and choose which one opens by default. Tap a program to view
            its workout days, or edit to change exercises, sets, and reps.
          </MutedText>
        </>
      ) : null}

      <PrimaryButton
        title="New program"
        onPress={() => router.push("/workout-program-editor")}
        style={showIntro ? styles.newBtn : undefined}
      />

      {loading ? (
        <MutedText style={styles.loading}>Loading programs…</MutedText>
      ) : programs.length === 0 ? (
        <MutedText style={styles.empty}>
          No programs yet. Create one to build your workout days and exercises.
        </MutedText>
      ) : (
        <View style={styles.list}>
          {programs.map((p) => (
            <View key={p.id} style={styles.row}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name}>{p.name}</Text>
                <MutedText>
                  {p.dayCount} day{p.dayCount === 1 ? "" : "s"}
                  {p.isActive ? " · Default" : ""}
                </MutedText>
              </View>
              <GhostButton
                title="Open"
                onPress={() =>
                  router.push({
                    pathname: "/workout-programs/plan",
                    params: { programId: String(p.id) },
                  })
                }
              />
              <GhostButton
                title="Edit"
                onPress={() =>
                  router.push({
                    pathname: "/workout-program-editor",
                    params: { programId: String(p.id) },
                  })
                }
              />
              <GhostButton title="Delete" onPress={() => remove(p)} />
            </View>
          ))}
        </View>
      )}

      {hint ? <MutedText error>{hint}</MutedText> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 4, marginBottom: 4, lineHeight: 20 },
  newBtn: { marginTop: 12 },
  loading: { marginTop: 12 },
  empty: { marginTop: 12, lineHeight: 20 },
  list: { marginTop: 12, gap: 10 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  name: { fontWeight: "700", fontSize: 16 },
});

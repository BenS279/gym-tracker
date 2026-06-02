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
import { useColors } from "../../theme/ThemeContext";

interface WorkoutProgramsPanelProps {
  /** Show intro copy at the top. */
  showIntro?: boolean;
  /** Highlight the program currently open in the editor. */
  activeProgramId?: number;
  /** Replace routes when opening editor/plan (avoids stacking screens). */
  replaceNavigation?: boolean;
  onProgramsChanged?: () => void;
  onActiveProgramDeleted?: () => void;
}

export function WorkoutProgramsPanel({
  showIntro,
  activeProgramId,
  replaceNavigation,
  onProgramsChanged,
  onActiveProgramDeleted,
}: WorkoutProgramsPanelProps) {
  const colors = useColors();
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

  const navigate = (pathname: "/workout-program-editor" | "/workout-programs/plan", params?: Record<string, string>) => {
    const route = { pathname, params } as const;
    if (replaceNavigation) {
      router.replace(route);
    } else {
      router.push(route);
    }
  };

  const remove = (p: ProgramSummary) => {
    confirmAction("Delete program?", p.name, async () => {
      try {
        await deleteProgram(p.id);
        await load();
        onProgramsChanged?.();
        if (activeProgramId != null && p.id === activeProgramId) {
          onActiveProgramDeleted?.();
        }
      } catch (err) {
        showAlert("Error", err instanceof Error ? err.message : "Could not delete.");
      }
    });
  };

  const isNewProgramEditor = activeProgramId == null || activeProgramId === 0;

  return (
    <Card>
      {showIntro ? (
        <>
          <SectionTitle>My workout programs</SectionTitle>
          <MutedText style={styles.intro}>
            Switch between plans, create new ones, or open a program to start training. The program
            you edit below is marked as &quot;Editing&quot;.
          </MutedText>
        </>
      ) : null}

      {!isNewProgramEditor ? (
        <PrimaryButton
          title="New program"
          onPress={() => navigate("/workout-program-editor")}
          style={showIntro ? styles.newBtn : undefined}
        />
      ) : null}

      {loading ? (
        <MutedText style={styles.loading}>Loading programs…</MutedText>
      ) : programs.length === 0 ? (
        <MutedText style={styles.empty}>
          No programs yet. Save the program below to create your first plan.
        </MutedText>
      ) : (
        <View style={styles.list}>
          {programs.map((p) => {
            const isEditing = activeProgramId != null && p.id === activeProgramId;
            return (
              <View
                key={p.id}
                style={[
                  styles.row,
                  isEditing && {
                    borderColor: colors.accent,
                    backgroundColor: colors.pillBg,
                  },
                ]}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.name}>{p.name}</Text>
                  <MutedText>
                    {p.dayCount} day{p.dayCount === 1 ? "" : "s"}
                    {p.isActive ? " · Default" : ""}
                    {isEditing ? " · Editing" : ""}
                  </MutedText>
                </View>
                <GhostButton
                  title="Open"
                  onPress={() =>
                    navigate("/workout-programs/plan", { programId: String(p.id) })
                  }
                />
                {isEditing ? null : (
                  <GhostButton
                    title="Edit"
                    onPress={() =>
                      navigate("/workout-program-editor", { programId: String(p.id) })
                    }
                  />
                )}
                <GhostButton title="Delete" onPress={() => remove(p)} />
              </View>
            );
          })}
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
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: 12,
    padding: 8,
  },
  name: { fontWeight: "700", fontSize: 16 },
});

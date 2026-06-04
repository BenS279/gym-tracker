import React, { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import {
  deleteProgram,
  duplicateProgram,
  fetchPrograms,
  sortPrograms,
  type ProgramSummary,
} from "../../lib/workout";
import { confirmAction, showAlert } from "../../lib/confirm";
import { Card } from "../Card";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SectionTitle } from "../SectionTitle";
import { useColors } from "../../theme/ThemeContext";
import { useAuth } from "../../theme/AuthContext";
import { canManageWorkoutPlans } from "../../lib/coachingAccess";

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
  const { user } = useAuth();
  const plansEditable = canManageWorkoutPlans(user);
  const colors = useColors();
  const [programs, setPrograms] = useState<ProgramSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [hint, setHint] = useState("");
  const [duplicatingId, setDuplicatingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPrograms(sortPrograms(await fetchPrograms()));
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

  const sortedPrograms = useMemo(() => sortPrograms(programs), [programs]);

  const navigate = (
    pathname: "/workout-program-editor" | "/workout-programs/plan",
    params?: Record<string, string>
  ) => {
    const route = { pathname, params } as const;
    if (replaceNavigation) {
      router.replace(route);
    } else {
      router.push(route);
    }
  };

  const remove = (p: ProgramSummary) => {
    confirmAction(
      "Delete workout program?",
      `Are you sure you want to delete "${p.name}"? This workout plan and all of its days will be permanently removed.`,
      async () => {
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
      },
      { confirmLabel: "Delete program" }
    );
  };

  const duplicate = (p: ProgramSummary) => {
    setDuplicatingId(p.id);
    setHint("");
    void (async () => {
      try {
        const copy = await duplicateProgram(p.id);
        await load();
        onProgramsChanged?.();
        navigate("/workout-program-editor", { programId: String(copy.id) });
      } catch (err) {
        showAlert("Error", err instanceof Error ? err.message : "Could not duplicate.");
      } finally {
        setDuplicatingId(null);
      }
    })();
  };

  const isCreating = activeProgramId == null || activeProgramId === 0;

  const startNewProgram = () => {
    navigate("/workout-program-editor");
  };

  return (
    <Card>
      {showIntro ? (
        <>
          <SectionTitle>My workout programs</SectionTitle>
          <MutedText style={styles.intro}>
            Switch between plans or duplicate one as a starting point. Your default plan is listed
            first — build or edit the plan in the section below.
          </MutedText>
        </>
      ) : null}

      {loading ? (
        <MutedText style={styles.loading}>Loading programs…</MutedText>
      ) : sortedPrograms.length === 0 ? (
        <MutedText style={styles.empty}>
          No programs yet. Save the program below to create your first plan.
        </MutedText>
      ) : (
        <View style={styles.list}>
          {sortedPrograms.map((p) => {
            const isEditing = activeProgramId != null && p.id === activeProgramId;
            const isDefault = p.isActive;
            const isDuplicating = duplicatingId === p.id;

            return (
              <View
                key={p.id}
                style={[
                  styles.row,
                  {
                    borderColor: isDefault
                      ? colors.accent
                      : isEditing
                        ? colors.accent
                        : colors.border,
                    borderWidth: isDefault ? 2 : 1,
                    backgroundColor: isDefault
                      ? colors.pillBg
                      : isEditing
                        ? colors.inputBg
                        : undefined,
                  },
                ]}
              >
                <View style={styles.rowMain}>
                  <View style={styles.rowTitleLine}>
                    <Text style={styles.name}>{p.name}</Text>
                    {isDefault ? (
                      <View style={[styles.defaultBadge, { backgroundColor: colors.buttonBg }]}>
                        <Text style={[styles.defaultBadgeText, { color: colors.buttonText }]}>
                          Default
                        </Text>
                      </View>
                    ) : null}
                    {isEditing ? (
                      <View style={[styles.editingBadge, { borderColor: colors.accent }]}>
                        <Text style={[styles.editingBadgeText, { color: colors.accent }]}>
                          Editing
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <MutedText>
                    {p.dayCount} day{p.dayCount === 1 ? "" : "s"}
                    {isDefault ? " · Opens from home screen" : ""}
                  </MutedText>
                </View>
                <View style={styles.actions}>
                  <GhostButton
                    title="Open"
                    onPress={() =>
                      navigate("/workout-programs/plan", { programId: String(p.id) })
                    }
                    disabled={isDuplicating}
                  />
                  {isEditing || !plansEditable ? null : (
                    <GhostButton
                      title="Edit"
                      onPress={() =>
                        navigate("/workout-program-editor", { programId: String(p.id) })
                      }
                      disabled={isDuplicating}
                    />
                  )}
                  {plansEditable ? (
                    <GhostButton
                      title={isDuplicating ? "Duplicating…" : "Duplicate"}
                      onPress={() => duplicate(p)}
                      disabled={isDuplicating || duplicatingId != null}
                    />
                  ) : null}
                  {plansEditable ? (
                    <GhostButton
                      title="Delete"
                      onPress={() => remove(p)}
                      disabled={isDuplicating}
                    />
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {plansEditable ? (
        <PrimaryButton
          title={isCreating ? "Start another program" : "New program"}
          onPress={startNewProgram}
          style={styles.newBtn}
        />
      ) : null}

      {hint ? <MutedText error>{hint}</MutedText> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 4, marginBottom: 4, lineHeight: 20 },
  newBtn: { marginTop: 16 },
  loading: { marginTop: 12 },
  empty: { marginTop: 12, lineHeight: 20 },
  list: { marginTop: 12, gap: 10 },
  row: {
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  rowMain: { gap: 4 },
  rowTitleLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  name: { fontWeight: "700", fontSize: 16 },
  defaultBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  defaultBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  editingBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  editingBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
});

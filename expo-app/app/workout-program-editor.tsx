import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { showAlert } from "../src/lib/confirm";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { FormInput } from "../src/components/FormInput";
import { GhostButton } from "../src/components/GhostButton";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { WorkoutDayEditor } from "../src/components/WorkoutDayEditor";
import { WorkoutProgramsPanel } from "../src/components/workout/WorkoutProgramsPanel";
import {
  editorDayToSavePayload,
  newEditorDay,
  repRangeLabel,
  repRangeTextFromSets,
  type EditorDay,
} from "../src/lib/workoutProgramEditor";
import { fetchProgram, saveProgram, type ProgramDayDetail } from "../src/lib/workout";
import { useColors } from "../src/theme/ThemeContext";
import { useAuth } from "../src/theme/AuthContext";
import {
  canEditPlans,
  canManageWorkoutPlans,
  coachedWorkoutPlanMessage,
} from "../src/lib/coachingAccess";
import { CoachManagedPlansBanner } from "../src/components/CoachManagedPlansBanner";

function DaySummaryCard({
  day,
  dayIndex,
  isEditing,
  onEdit,
}: {
  day: EditorDay;
  dayIndex: number;
  isEditing: boolean;
  onEdit: () => void;
}) {
  const colors = useColors();
  const isRest = day.dayType === "rest";

  return (
    <View style={styles.dayHeader}>
      <View style={styles.dayHeaderLeft}>
        <Text style={[styles.dayIndex, { color: colors.muted }]}>Day {dayIndex + 1}</Text>
        <Text style={[styles.dayTitle, { color: colors.text }]} numberOfLines={1}>
          {day.name.trim() || (isRest ? "Rest day" : `Day ${dayIndex + 1}`)}
        </Text>
        <View style={styles.dayMeta}>
          <View
            style={[
              styles.typePill,
              {
                backgroundColor: isRest ? colors.inputBg : colors.pillBg,
                borderColor: isRest ? colors.border : colors.accent,
              },
            ]}
          >
            <Text
              style={{
                color: isRest ? colors.muted : colors.accent,
                fontSize: 12,
                fontWeight: "700",
              }}
            >
              {isRest ? "Rest" : "Workout"}
            </Text>
          </View>
          {!isRest ? (
            <MutedText>
              {day.exercises.length} exercise{day.exercises.length === 1 ? "" : "s"}
            </MutedText>
          ) : null}
        </View>
      </View>
      {!isEditing ? (
        <Pressable
          onPress={onEdit}
          style={({ pressed }) => [
            styles.editDayBtn,
            {
              borderColor: colors.accent,
              backgroundColor: pressed ? colors.pillBg : colors.ghostBg,
            },
          ]}
        >
          <Text style={[styles.editDayBtnText, { color: colors.accent }]}>Edit day</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function DayPreviewList({ day }: { day: EditorDay }) {
  const colors = useColors();

  if (day.dayType === "rest") {
    return <MutedText style={styles.previewLead}>Recovery day — no exercises.</MutedText>;
  }

  if (day.exercises.length === 0) {
    return (
      <MutedText style={styles.previewLead}>No exercises yet. Tap Edit day to add movements.</MutedText>
    );
  }

  return (
    <View style={styles.previewList}>
      {day.exercises.slice(0, 5).map((ex, i) => (
        <View key={`${day.clientKey}-preview-${i}`} style={[styles.previewRow, { borderColor: colors.border }]}>
          <View style={[styles.previewOrder, { backgroundColor: colors.buttonBg }]}>
            <Text style={[styles.previewOrderText, { color: colors.buttonText }]}>{i + 1}</Text>
          </View>
          <View style={styles.previewMain}>
            <Text style={[styles.previewName, { color: colors.text }]} numberOfLines={1}>
              {ex.exerciseName || "Unnamed exercise"}
            </Text>
            <Text style={[styles.previewStats, { color: colors.muted }]}>
              {ex.sets.length}×{repRangeLabel(ex)} · {ex.restSeconds}s
            </Text>
          </View>
        </View>
      ))}
      {day.exercises.length > 5 ? (
        <MutedText>+{day.exercises.length - 5} more</MutedText>
      ) : null}
    </View>
  );
}

export default function WorkoutProgramEditorScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const plansEditable = canEditPlans(user);
  const canManagePlans = canManageWorkoutPlans(user);
  const { programId: programIdParam } = useLocalSearchParams<{ programId?: string }>();
  const programId = programIdParam ? Number(programIdParam) : 0;

  const [name, setName] = useState("");
  const [days, setDays] = useState<EditorDay[]>([newEditorDay(0)]);
  const [isActive, setIsActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState("");
  const [editingDayKey, setEditingDayKey] = useState<string | null>(null);
  const [panelKey, setPanelKey] = useState(0);
  const loadGeneration = useRef(0);

  const resetForNewProgram = useCallback(() => {
    setName("");
    setDays([newEditorDay(0)]);
    setIsActive(false);
    setEditingDayKey(null);
    setHint("");
  }, []);

  const load = useCallback(async () => {
    const generation = ++loadGeneration.current;
    try {
      if (programId > 0) {
        const data = await fetchProgram(programId);
        if (generation !== loadGeneration.current) return;
        setName(data.program.name);
        setIsActive(data.program.isActive);
        const loadedDays: EditorDay[] = [];
        for (const d of data.days ?? []) {
          if (generation !== loadGeneration.current) return;
          if (d.dayType === "rest") {
            loadedDays.push({
              clientKey: `d-${d.id}`,
              name: d.name,
              dayType: "rest",
              exercises: [],
            });
            continue;
          }
          const detail = await fetchProgram(programId, d.id);
          const day = detail.day as ProgramDayDetail | undefined;
          loadedDays.push({
            clientKey: `d-${d.id}`,
            name: d.name,
            dayType: "workout",
            exercises: (day?.exercises ?? []).map((ex) => {
              const sets = ex.sets.map((s) => ({
                setNumber: s.setNumber,
                repMin: s.repMin,
                repMax: s.repMax,
              }));
              return {
                exerciseId: ex.exerciseId,
                exerciseName: ex.exerciseName,
                restSeconds: ex.restSeconds,
                notesTemplate: ex.notesTemplate ?? "",
                repRangeText: repRangeTextFromSets(sets),
                sets,
              };
            }),
          });
        }
        if (loadedDays.length) setDays(loadedDays);
      } else {
        resetForNewProgram();
      }

      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load.");
    }
  }, [programId, resetForNewProgram]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!canManagePlans) {
      router.replace("/workout-programs");
    }
  }, [canManagePlans]);

  useFocusEffect(
    useCallback(() => {
      setPanelKey((k) => k + 1);
    }, [])
  );

  const updateDay = (clientKey: string, next: EditorDay) => {
    setDays((prev) => prev.map((d) => (d.clientKey === clientKey ? next : d)));
  };

  const removeDay = (clientKey: string) => {
    setDays((prev) => prev.filter((d) => d.clientKey !== clientKey));
    setEditingDayKey((key) => (key === clientKey ? null : key));
  };

  const startEditDay = (clientKey: string) => {
    setEditingDayKey(clientKey);
  };

  const save = async () => {
    if (!name.trim()) {
      showAlert("Name required", "Enter a program name.");
      return;
    }
    setSaving(true);
    loadGeneration.current += 1;
    try {
      await saveProgram({
        id: programId > 0 ? programId : undefined,
        name: name.trim(),
        isActive,
        days: days.map((d, i) => editorDayToSavePayload(d, i)),
      });
      router.back();
    } catch (err) {
      showAlert("Error", err instanceof Error ? err.message : "Could not save program.");
    } finally {
      setSaving(false);
    }
  };

  const isCreating = programId === 0;
  const saveLabel = isCreating ? "Create program" : "Save changes";

  if (!canManagePlans) {
    return (
      <Screen scroll contentStyle={styles.screenContent}>
        <AppHeader subtitle="Workout programs" back />
        <CoachManagedPlansBanner user={user} />
        <MutedText style={styles.lead}>{coachedWorkoutPlanMessage(user)}</MutedText>
      </Screen>
    );
  }

  if (!plansEditable) {
    return (
      <Screen scroll contentStyle={styles.screenContent}>
        <AppHeader subtitle="Workout programs" back />
        <CoachManagedPlansBanner user={user} />
        <MutedText style={styles.lead}>
          Your coach manages workout plans. Open a program to follow workouts; edits are done in the
          coach portal.
        </MutedText>
        <WorkoutProgramsPanel
          key={panelKey}
          showIntro
          activeProgramId={programId > 0 ? programId : undefined}
          replaceNavigation
        />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={styles.screenContent}>
      <AppHeader subtitle={isCreating ? "New workout plan" : "Edit workout plan"} back />

      <WorkoutProgramsPanel
        key={panelKey}
        showIntro
        activeProgramId={programId > 0 ? programId : undefined}
        replaceNavigation
        onProgramsChanged={() => setPanelKey((k) => k + 1)}
        onActiveProgramDeleted={() => {
          resetForNewProgram();
          router.replace("/workout-program-editor");
        }}
      />

      <Card style={styles.planCard}>
        <SectionTitle style={styles.sectionTitle}>
          {isCreating ? "Build your workout plan" : "Workout plan"}
        </SectionTitle>
        <MutedText style={styles.lead}>
          {isCreating
            ? "Give your plan a name, add training days, then tap Edit day on each one to add exercises."
            : "Update the plan name, default setting, or training days below. Tap Edit day to change exercises."}
        </MutedText>

        <View style={styles.planFields}>
          <FormInput
            label="Program name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Push Pull Legs"
          />
          <View style={[styles.switchRow, { borderColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchLabel, { color: colors.text }]}>Default plan</Text>
              <MutedText>Open this plan when you tap Workouts on the home screen</MutedText>
            </View>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              trackColor={{ false: colors.border, true: colors.accent }}
            />
          </View>
        </View>

        <View style={[styles.sectionDivider, { backgroundColor: colors.border }]} />

        <Text style={[styles.daysHeading, { color: colors.text }]}>Training days</Text>
        <MutedText style={styles.daysHint}>
          Add workout and rest days in order — for example Push, Pull, Legs, then Rest.
        </MutedText>

        {days.length === 0 ? (
          <MutedText>No days yet. Add your first workout or rest day below.</MutedText>
        ) : null}

        <View style={styles.dayList}>
          {days.map((day, di) => {
            const isEditing = editingDayKey === day.clientKey;
            return (
              <View
                key={day.clientKey}
                style={[
                  styles.dayCard,
                  {
                    borderColor: isEditing ? colors.accent : colors.border,
                    backgroundColor: isEditing ? colors.panel : colors.inputBg,
                  },
                ]}
              >
                <DaySummaryCard
                  day={day}
                  dayIndex={di}
                  isEditing={isEditing}
                  onEdit={() => startEditDay(day.clientKey)}
                />

                {!isEditing ? <DayPreviewList day={day} /> : null}

                {isEditing ? (
                  <>
                    <WorkoutDayEditor
                      day={day}
                      dayIndex={di}
                      onChange={(next) => updateDay(day.clientKey, next)}
                      onRemove={() => removeDay(day.clientKey)}
                      onDone={() => setEditingDayKey(null)}
                    />
                    <PrimaryButton
                      title={saveLabel}
                      onPress={save}
                      loading={saving}
                      style={styles.daySaveBtn}
                    />
                  </>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.addDayRow}>
          <GhostButton
            title="+ Workout day"
            onPress={() => {
              setEditingDayKey(null);
              setDays((prev) => [...prev, newEditorDay(prev.length)]);
            }}
          />
          <GhostButton
            title="+ Rest day"
            onPress={() => {
              setEditingDayKey(null);
              setDays((prev) => [...prev, newEditorDay(prev.length, "rest")]);
            }}
          />
        </View>

        {editingDayKey == null ? (
          <PrimaryButton title={saveLabel} onPress={save} loading={saving} style={styles.saveBtn} />
        ) : null}
      </Card>

      {hint ? <MutedText error>{hint}</MutedText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: 96,
  },
  planCard: {
    gap: 0,
  },
  sectionTitle: {
    marginBottom: 4,
  },
  lead: {
    lineHeight: 21,
    marginBottom: 16,
  },
  planFields: {
    gap: 14,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  switchLabel: {
    fontWeight: "600",
    fontSize: 15,
  },
  sectionDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 20,
  },
  daysHeading: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  daysHint: {
    lineHeight: 20,
    marginBottom: 14,
  },
  saveBtn: {
    marginTop: 20,
  },
  daySaveBtn: {
    marginTop: 12,
  },
  dayList: { gap: 12 },
  dayCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  dayHeaderLeft: { flex: 1, minWidth: 0, gap: 2 },
  dayIndex: { fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.4 },
  dayTitle: { fontSize: 18, fontWeight: "800" },
  dayMeta: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 },
  typePill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  editDayBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  editDayBtnText: { fontSize: 14, fontWeight: "700" },
  previewLead: { lineHeight: 20 },
  previewList: { gap: 6 },
  previewRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  previewOrder: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 1,
  },
  previewOrderText: { fontSize: 12, fontWeight: "800" },
  previewMain: { flex: 1, minWidth: 0, gap: 2 },
  previewName: { fontSize: 14, fontWeight: "600" },
  previewStats: { fontSize: 12, fontWeight: "500" },
  addDayRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 },
});

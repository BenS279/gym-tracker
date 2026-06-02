import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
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
  type EditorDay,
} from "../src/lib/workoutProgramEditor";
import { fetchProgram, saveProgram, type ProgramDayDetail } from "../src/lib/workout";
import { useColors } from "../src/theme/ThemeContext";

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
          <Text style={[styles.previewName, { color: colors.text }]} numberOfLines={1}>
            {ex.exerciseName || "Unnamed exercise"}
          </Text>
          <Text style={[styles.previewStats, { color: colors.muted }]}>
            {ex.sets.length}×{repRangeLabel(ex)} · {ex.restSeconds}s
          </Text>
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
  const { programId: programIdParam } = useLocalSearchParams<{ programId?: string }>();
  const programId = programIdParam ? Number(programIdParam) : 0;

  const [name, setName] = useState("");
  const [days, setDays] = useState<EditorDay[]>([newEditorDay(0)]);
  const [isActive, setIsActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState("");
  const [editingDayKey, setEditingDayKey] = useState<string | null>(null);
  const [panelKey, setPanelKey] = useState(0);

  const resetForNewProgram = useCallback(() => {
    setName("");
    setDays([newEditorDay(0)]);
    setIsActive(false);
    setEditingDayKey(null);
    setHint("");
  }, []);

  const load = useCallback(async () => {
    try {
      if (programId > 0) {
        const data = await fetchProgram(programId);
        setName(data.program.name);
        setIsActive(data.program.isActive);
        const loadedDays: EditorDay[] = [];
        for (const d of data.days ?? []) {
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
            exercises: (day?.exercises ?? []).map((ex) => ({
              exerciseId: ex.exerciseId,
              exerciseName: ex.exerciseName,
              restSeconds: ex.restSeconds,
              notesTemplate: ex.notesTemplate ?? "",
              sets: ex.sets.map((s) => ({
                setNumber: s.setNumber,
                repMin: s.repMin,
                repMax: s.repMax,
              })),
            })),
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

  return (
    <Screen scroll contentStyle={styles.screenContent}>
      <AppHeader subtitle="Edit workouts" back />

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

      <Card>
        <SectionTitle>{programId > 0 ? "Edit program" : "New program"}</SectionTitle>
        <FormInput
          label="Program name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Push Pull Legs"
        />
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>Default program</Text>
            <MutedText>Use this plan when you open Workouts</MutedText>
          </View>
          <Switch
            value={isActive}
            onValueChange={setIsActive}
            trackColor={{ false: colors.border, true: colors.accent }}
          />
        </View>
        {programId === 0 ? (
          <PrimaryButton
            title="Create program"
            onPress={save}
            loading={saving}
            style={styles.createBtn}
          />
        ) : null}
      </Card>

      <Card>
        <SectionTitle>Workout days</SectionTitle>
        <MutedText style={{ marginBottom: 12 }}>
          Each day is listed below. Tap Edit day to add exercises, sets, and rest — like editing a meal on Nutrition Plans.
        </MutedText>

        {days.length === 0 ? (
          <MutedText>No days yet. Add a workout or rest day below.</MutedText>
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
                  <WorkoutDayEditor
                    day={day}
                    dayIndex={di}
                    onChange={(next) => updateDay(day.clientKey, next)}
                    onRemove={() => removeDay(day.clientKey)}
                    onDone={() => setEditingDayKey(null)}
                  />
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
      </Card>

      {programId > 0 ? (
        <PrimaryButton title="Save program" onPress={save} loading={saving} />
      ) : null}
      {hint ? <MutedText error>{hint}</MutedText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: 96,
  },
  createBtn: {
    marginTop: 16,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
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
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  previewName: { flex: 1, fontSize: 14, fontWeight: "600" },
  previewStats: { fontSize: 12, fontWeight: "500" },
  addDayRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 },
});

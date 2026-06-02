import React, { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { FormInput } from "./FormInput";
import { GhostButton } from "./GhostButton";
import { InlineExerciseField } from "./InlineExerciseField";
import { MutedText } from "./MutedText";
import { PrimaryButton } from "./PrimaryButton";
import { SectionTitle } from "./SectionTitle";
import type { EditorDay, EditorExercise } from "../lib/workoutProgramEditor";
import {
  exerciseRowFromPick,
  repRangeLabel,
} from "../lib/workoutProgramEditor";
import type { Exercise } from "../lib/workout";
import { useColors } from "../theme/ThemeContext";

interface WorkoutDayEditorProps {
  day: EditorDay;
  dayIndex: number;
  onChange: (day: EditorDay) => void;
  onRemove: () => void;
  onDone: () => void;
}

function CompactStatInput({
  label,
  value,
  onChangeText,
  keyboardType = "default",
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: "default" | "number-pad";
}) {
  const colors = useColors();
  return (
    <View style={styles.statCell}>
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
      <FormInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        containerStyle={styles.statInputWrap}
        style={styles.statInput}
      />
    </View>
  );
}

function ExerciseEditorBlock({
  exercise,
  index,
  onChange,
  onRemove,
  isReplacing,
  onStartReplace,
  onSelectReplace,
  onCancelReplace,
}: {
  exercise: EditorExercise;
  index: number;
  onChange: (ex: EditorExercise) => void;
  onRemove: () => void;
  isReplacing: boolean;
  onStartReplace: () => void;
  onSelectReplace: (picked: Exercise) => void;
  onCancelReplace: () => void;
}) {
  const colors = useColors();

  const updateSetsCount = (raw: string) => {
    const n = Math.max(1, Math.min(12, Math.trunc(Number(raw) || 1)));
    const sets = Array.from({ length: n }, (_, i) => ({
      setNumber: i + 1,
      repMin: exercise.sets[i]?.repMin ?? 8,
      repMax: exercise.sets[i]?.repMax ?? 12,
    }));
    onChange({ ...exercise, sets });
  };

  const updateRepRange = (raw: string) => {
    const parts = raw.split(/[-–]/).map((x) => Math.trunc(Number(x.trim())));
    const repMin = parts[0] || 8;
    const repMax = parts[1] || repMin;
    onChange({
      ...exercise,
      sets: exercise.sets.map((s) => ({ ...s, repMin, repMax })),
    });
  };

  return (
    <View style={[styles.exerciseCard, { borderColor: colors.border, backgroundColor: colors.inputBg }]}>
      <View style={styles.exerciseTop}>
        <View style={[styles.orderBadge, { backgroundColor: colors.buttonBg }]}>
          <Text style={[styles.orderBadgeText, { color: colors.buttonText }]}>{index + 1}</Text>
        </View>
        <View style={styles.exerciseNameWrap}>
          <InlineExerciseField
            exerciseName={exercise.exerciseName}
            active={isReplacing}
            onActivate={onStartReplace}
            onSelect={onSelectReplace}
            onClose={onCancelReplace}
          />
        </View>
      </View>

      <View style={styles.statsRow}>
        <CompactStatInput
          label="Sets"
          value={String(exercise.sets.length)}
          onChangeText={updateSetsCount}
          keyboardType="number-pad"
        />
        <CompactStatInput
          label="Reps"
          value={repRangeLabel(exercise)}
          onChangeText={updateRepRange}
          keyboardType="number-pad"
        />
        <CompactStatInput
          label="Rest (s)"
          value={String(exercise.restSeconds)}
          onChangeText={(v) =>
            onChange({ ...exercise, restSeconds: Math.max(0, Math.trunc(Number(v) || 90)) })
          }
          keyboardType="number-pad"
        />
      </View>

      <FormInput
        label="Notes (optional)"
        value={exercise.notesTemplate}
        onChangeText={(v) => onChange({ ...exercise, notesTemplate: v })}
        placeholder="Coaching cues for this movement"
      />

      <Pressable onPress={onRemove} style={styles.removeLink}>
        <Text style={{ color: colors.error, fontWeight: "600", fontSize: 14 }}>Remove exercise</Text>
      </Pressable>
    </View>
  );
}

export function WorkoutDayEditor({
  day,
  dayIndex,
  onChange,
  onRemove,
  onDone,
}: WorkoutDayEditorProps) {
  const colors = useColors();
  const [addingExercise, setAddingExercise] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);

  const updateExercise = (index: number, next: EditorExercise) => {
    const exercises = [...day.exercises];
    exercises[index] = next;
    onChange({ ...day, exercises });
  };

  const appendExercise = (exercise: Exercise) => {
    onChange({ ...day, exercises: [...day.exercises, exerciseRowFromPick(exercise)] });
    setAddingExercise(false);
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.editBanner, { backgroundColor: colors.pillBg, borderColor: colors.border }]}>
        <MutedText style={{ flex: 1 }}>
          Editing day {dayIndex + 1}. Changes apply when you save the program.
        </MutedText>
        <Pressable onPress={onDone} style={[styles.doneBtn, { borderColor: colors.accent }]}>
          <Text style={{ color: colors.accent, fontWeight: "700" }}>Done</Text>
        </Pressable>
      </View>

      <FormInput
        label="Day name"
        value={day.name}
        onChangeText={(name) => onChange({ ...day, name })}
        placeholder="e.g. Push, Pull, Legs"
      />

      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: "600" }}>Rest day</Text>
          <MutedText>No exercises — recovery only</MutedText>
        </View>
        <Switch
          value={day.dayType === "rest"}
          onValueChange={(rest) =>
            onChange({
              ...day,
              dayType: rest ? "rest" : "workout",
              exercises: rest ? [] : day.exercises,
            })
          }
          trackColor={{ false: colors.border, true: colors.accent }}
        />
      </View>

      {day.dayType === "workout" ? (
        <>
          <SectionTitle style={{ marginTop: 8, marginBottom: 4 }}>Exercises</SectionTitle>
          <MutedText style={{ marginBottom: 8 }}>
            Search the exercise database or submit a missing movement for approval.
          </MutedText>

          {day.exercises.length === 0 && !addingExercise ? (
            <View style={[styles.emptyBox, { borderColor: colors.border }]}>
              <MutedText>No exercises yet. Add your first movement below.</MutedText>
            </View>
          ) : null}

          {day.exercises.map((ex, ei) => (
            <ExerciseEditorBlock
              key={`${day.clientKey}-ex-${ei}`}
              exercise={ex}
              index={ei}
              onChange={(next) => updateExercise(ei, next)}
              onRemove={() =>
                onChange({ ...day, exercises: day.exercises.filter((_, i) => i !== ei) })
              }
              isReplacing={replacingIndex === ei}
              onStartReplace={() => {
                setAddingExercise(false);
                setReplacingIndex(ei);
              }}
              onSelectReplace={(picked) => {
                updateExercise(ei, {
                  ...ex,
                  exerciseId: picked.id,
                  exerciseName: picked.name,
                  notesTemplate: picked.defaultNotes ?? ex.notesTemplate,
                });
                setReplacingIndex(null);
              }}
              onCancelReplace={() => setReplacingIndex(null)}
            />
          ))}

          {addingExercise ? (
            <View style={[styles.addPanel, { borderColor: colors.accent }]}>
              <MutedText style={{ fontWeight: "600" }}>Add exercise</MutedText>
              <InlineExerciseField
                exerciseName=""
                active
                onActivate={() => {}}
                onSelect={appendExercise}
                onClose={() => setAddingExercise(false)}
              />
              <GhostButton title="Cancel" onPress={() => setAddingExercise(false)} />
            </View>
          ) : (
            <PrimaryButton
              title="+ Add exercise"
              onPress={() => {
                setReplacingIndex(null);
                setAddingExercise(true);
              }}
            />
          )}
        </>
      ) : (
        <View style={[styles.restBox, { backgroundColor: colors.pillBg, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontWeight: "600" }}>Rest day</Text>
          <MutedText style={{ marginTop: 4 }}>No exercises scheduled. Toggle off to add a workout.</MutedText>
        </View>
      )}

      <Pressable onPress={onRemove} style={styles.deleteDay}>
        <Text style={{ color: colors.error, fontWeight: "600", textAlign: "center" }}>Delete this day</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  editBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  doneBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4,
  },
  emptyBox: {
    borderWidth: 1,
    borderRadius: 12,
    borderStyle: "dashed",
    padding: 16,
    alignItems: "center",
  },
  exerciseCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  exerciseTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  orderBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  orderBadgeText: { fontSize: 13, fontWeight: "800" },
  exerciseNameWrap: { flex: 1, minWidth: 0 },
  statsRow: {
    flexDirection: "row",
    gap: 8,
  },
  statCell: { flex: 1, minWidth: 0 },
  statLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  statInputWrap: { gap: 0 },
  statInput: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 15,
    textAlign: "center",
  },
  removeLink: { alignSelf: "flex-start", paddingVertical: 2 },
  addPanel: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  restBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  deleteDay: { marginTop: 8, paddingVertical: 8 },
});

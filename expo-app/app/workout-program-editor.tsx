import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { showAlert } from "../src/lib/confirm";
import { Picker } from "@react-native-picker/picker";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { FormInput } from "../src/components/FormInput";
import { GhostButton } from "../src/components/GhostButton";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import {
  fetchExercises,
  fetchProgram,
  saveProgram,
  type DayType,
  type Exercise,
  type ProgramDayDetail,
} from "../src/lib/workout";
import { useColors } from "../src/theme/ThemeContext";

type EditorDay = {
  clientKey: string;
  name: string;
  dayType: DayType;
  exercises: Array<{
    exerciseId: number;
    exerciseName: string;
    restSeconds: number;
    notesTemplate: string;
    sets: Array<{ setNumber: number; repMin: number; repMax: number }>;
  }>;
};

function newDay(sortOrder: number, dayType: DayType = "workout"): EditorDay {
  return {
    clientKey: `d-${Date.now()}-${sortOrder}`,
    name: dayType === "rest" ? "Rest day" : `Day ${sortOrder + 1}`,
    dayType,
    exercises: [],
  };
}

export default function WorkoutProgramEditorScreen() {
  const colors = useColors();
  const { programId: programIdParam } = useLocalSearchParams<{ programId?: string }>();
  const programId = programIdParam ? Number(programIdParam) : 0;

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [name, setName] = useState("");
  const [days, setDays] = useState<EditorDay[]>([newDay(0)]);
  const [isActive, setIsActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState("");

  const load = useCallback(async () => {
    try {
      const allExercises = await fetchExercises();
      setExercises(allExercises);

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
      }

      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load.");
    }
  }, [programId]);

  useEffect(() => {
    load();
  }, [load]);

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
        days: days.map((d, i) => ({
          name: d.name.trim() || (d.dayType === "rest" ? "Rest day" : `Day ${i + 1}`),
          dayType: d.dayType,
          sortOrder: i,
          exercises:
            d.dayType === "rest"
              ? []
              : d.exercises.map((ex, ei) => ({
                  exerciseId: ex.exerciseId,
                  restSeconds: ex.restSeconds,
                  sortOrder: ei,
                  notesTemplate: ex.notesTemplate || null,
                  sets: ex.sets.length
                    ? ex.sets
                    : [{ setNumber: 1, repMin: 8, repMax: 12 }],
                })),
        })),
      });
      router.back();
    } catch (err) {
      showAlert("Error", err instanceof Error ? err.message : "Could not save program.");
    } finally {
      setSaving(false);
    }
  };

  const addExercise = (dayKey: string) => {
    if (!exercises.length) {
      showAlert("No exercises", "Add exercises in Settings → Workouts first.");
      return;
    }
    const ex = exercises[0];
    setDays((prev) =>
      prev.map((d) =>
        d.clientKey === dayKey
          ? {
              ...d,
              exercises: [
                ...d.exercises,
                {
                  exerciseId: ex.id,
                  exerciseName: ex.name,
                  restSeconds: 90,
                  notesTemplate: ex.defaultNotes ?? "",
                  sets: [
                    { setNumber: 1, repMin: 8, repMax: 12 },
                    { setNumber: 2, repMin: 8, repMax: 12 },
                  ],
                },
              ],
            }
          : d
      )
    );
  };

  return (
    <Screen scroll>
      <AppHeader subtitle={programId > 0 ? "Edit program" : "New program"} back />

      <Card>
        <FormInput label="Program name" value={name} onChangeText={setName} placeholder="e.g. Push Pull Legs" />
        <View style={styles.switchRow}>
          <Text style={{ color: colors.text }}>Set as default program</Text>
          <Switch
            value={isActive}
            onValueChange={setIsActive}
            trackColor={{ false: colors.border, true: colors.accent }}
          />
        </View>
      </Card>

      {days.map((day, di) => (
        <Card key={day.clientKey}>
          <FormInput
            label={`Day ${di + 1} name`}
            value={day.name}
            onChangeText={(v) =>
              setDays((prev) =>
                prev.map((d) => (d.clientKey === day.clientKey ? { ...d, name: v } : d))
              )
            }
          />
          <View style={styles.switchRow}>
            <Text style={{ color: colors.text }}>Rest day</Text>
            <Switch
              value={day.dayType === "rest"}
              onValueChange={(v) =>
                setDays((prev) =>
                  prev.map((d) =>
                    d.clientKey === day.clientKey
                      ? { ...d, dayType: v ? "rest" : "workout", exercises: v ? [] : d.exercises }
                      : d
                  )
                )
              }
              trackColor={{ false: colors.border, true: colors.accent }}
            />
          </View>

          {day.dayType === "workout" ? (
            <>
              {day.exercises.map((ex, ei) => (
                <View key={`${day.clientKey}-ex-${ei}`} style={[styles.exBlock, { borderColor: colors.border }]}>
                  <MutedText style={{ fontWeight: "700" }}>{ex.exerciseName}</MutedText>
                  <View style={[styles.picker, { borderColor: colors.border }]}>
                    <Picker
                      selectedValue={String(ex.exerciseId)}
                      onValueChange={(v) => {
                        const picked = exercises.find((e) => e.id === Number(v));
                        if (!picked) return;
                        setDays((prev) =>
                          prev.map((d) => {
                            if (d.clientKey !== day.clientKey) return d;
                            const next = [...d.exercises];
                            next[ei] = {
                              ...next[ei],
                              exerciseId: picked.id,
                              exerciseName: picked.name,
                              notesTemplate: picked.defaultNotes ?? "",
                            };
                            return { ...d, exercises: next };
                          })
                        );
                      }}
                      dropdownIconColor={colors.text}
                      style={{ color: colors.text }}
                    >
                      {exercises.map((e) => (
                        <Picker.Item key={e.id} label={e.name} value={String(e.id)} />
                      ))}
                    </Picker>
                  </View>
                  <FormInput
                    label="Sets"
                    value={String(ex.sets.length)}
                    onChangeText={(v) => {
                      const n = Math.max(1, Math.min(12, Math.trunc(Number(v) || 1)));
                      setDays((prev) =>
                        prev.map((d) => {
                          if (d.clientKey !== day.clientKey) return d;
                          const next = [...d.exercises];
                          const sets = Array.from({ length: n }, (_, i) => ({
                            setNumber: i + 1,
                            repMin: next[ei].sets[i]?.repMin ?? 8,
                            repMax: next[ei].sets[i]?.repMax ?? 12,
                          }));
                          next[ei] = { ...next[ei], sets };
                          return { ...d, exercises: next };
                        })
                      );
                    }}
                    keyboardType="number-pad"
                  />
                  <FormInput
                    label="Rep range (min–max)"
                    value={`${ex.sets[0]?.repMin ?? 8}–${ex.sets[0]?.repMax ?? 12}`}
                    onChangeText={(v) => {
                      const parts = v.split(/[-–]/).map((x) => Math.trunc(Number(x.trim())));
                      const repMin = parts[0] || 8;
                      const repMax = parts[1] || repMin;
                      setDays((prev) =>
                        prev.map((d) => {
                          if (d.clientKey !== day.clientKey) return d;
                          const next = [...d.exercises];
                          next[ei] = {
                            ...next[ei],
                            sets: next[ei].sets.map((s) => ({ ...s, repMin, repMax })),
                          };
                          return { ...d, exercises: next };
                        })
                      );
                    }}
                  />
                  <GhostButton
                    title="Remove exercise"
                    onPress={() =>
                      setDays((prev) =>
                        prev.map((d) =>
                          d.clientKey === day.clientKey
                            ? { ...d, exercises: d.exercises.filter((_, i) => i !== ei) }
                            : d
                        )
                      )
                    }
                  />
                </View>
              ))}
              {!exercises.length ? (
                <MutedText style={{ marginTop: 8 }}>
                  Add exercises in Settings → Workouts before adding them here.
                </MutedText>
              ) : null}
              <GhostButton title="+ Add exercise" onPress={() => addExercise(day.clientKey)} />
            </>
          ) : null}

          <GhostButton
            title="Remove day"
            onPress={() => setDays((prev) => prev.filter((d) => d.clientKey !== day.clientKey))}
          />
        </Card>
      ))}

      <View style={styles.row}>
        <GhostButton title="+ Workout day" onPress={() => setDays((prev) => [...prev, newDay(prev.length)])} />
        <GhostButton
          title="+ Rest day"
          onPress={() => setDays((prev) => [...prev, newDay(prev.length, "rest")])}
        />
      </View>

      <PrimaryButton title="Save program" onPress={save} loading={saving} />
      {hint ? <MutedText error>{hint}</MutedText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  picker: { borderWidth: 1, borderRadius: 12, overflow: "hidden", marginTop: 6 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  exBlock: { borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 10, gap: 6 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
});

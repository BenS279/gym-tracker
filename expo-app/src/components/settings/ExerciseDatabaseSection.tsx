import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Picker } from "@react-native-picker/picker";
import {
  deleteExercise,
  fetchExercises,
  MUSCLE_GROUPS,
  saveExercise,
  type Exercise,
} from "../../lib/workout";
import { confirmAction, showAlert } from "../../lib/confirm";
import { Card } from "../Card";
import { FormInput } from "../FormInput";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SettingsSectionHeader } from "../SettingsSectionHeader";
import { useColors } from "../../theme/ThemeContext";

interface ExerciseDatabaseSectionProps {
  onSaved: (message: string) => void;
}

const emptyForm = {
  editId: "",
  name: "",
  muscleGroup: "chest",
  equipment: "",
  defaultNotes: "",
};

export function ExerciseDatabaseSection({ onSaved }: ExerciseDatabaseSectionProps) {
  const colors = useColors();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [filterMuscle, setFilterMuscle] = useState("");
  const [hint, setHint] = useState("");

  const load = useCallback(async () => {
    try {
      const ex = await fetchExercises(filterMuscle ? { muscle: filterMuscle } : undefined);
      setExercises(ex);
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load exercises.");
    }
  }, [filterMuscle]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        muscleGroup: form.muscleGroup,
        equipment: form.equipment.trim() || null,
        defaultNotes: form.defaultNotes.trim() || null,
      };
      const editId = Number(form.editId);
      if (editId > 0) payload.id = editId;
      await saveExercise(payload);
      setForm(emptyForm);
      await load();
      onSaved("Exercise saved.");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save.");
    }
  };

  const startEdit = (ex: Exercise) => {
    setForm({
      editId: String(ex.id),
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      equipment: ex.equipment ?? "",
      defaultNotes: ex.defaultNotes ?? "",
    });
  };

  const remove = (ex: Exercise) => {
    confirmAction("Delete exercise?", ex.name, async () => {
      try {
        await deleteExercise(ex.id);
        await load();
        onSaved("Exercise deleted.");
      } catch (err) {
        showAlert("Error", err instanceof Error ? err.message : "Could not delete.");
      }
    });
  };

  return (
    <Card>
      <SettingsSectionHeader title="Exercise database" />
      <MutedText style={{ marginTop: 8 }}>
        Build your personal exercise library by muscle group for faster program building.
      </MutedText>

      <Text style={[styles.label, { color: colors.muted, marginTop: 12 }]}>Filter by muscle</Text>
      <View style={[styles.picker, { borderColor: colors.border }]}>
        <Picker
          selectedValue={filterMuscle}
          onValueChange={setFilterMuscle}
          dropdownIconColor={colors.text}
          style={{ color: colors.text }}
        >
          <Picker.Item label="All muscles" value="" />
          {MUSCLE_GROUPS.map((m) => (
            <Picker.Item key={m} label={m} value={m} />
          ))}
        </Picker>
      </View>

      <View style={styles.form}>
        <FormInput label="Name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
        <Text style={[styles.label, { color: colors.muted }]}>Muscle group</Text>
        <View style={[styles.picker, { borderColor: colors.border }]}>
          <Picker
            selectedValue={form.muscleGroup}
            onValueChange={(v) => setForm({ ...form, muscleGroup: v })}
            dropdownIconColor={colors.text}
            style={{ color: colors.text }}
          >
            {MUSCLE_GROUPS.map((m) => (
              <Picker.Item key={m} label={m} value={m} />
            ))}
          </Picker>
        </View>
        <FormInput
          label="Equipment (optional)"
          value={form.equipment}
          onChangeText={(v) => setForm({ ...form, equipment: v })}
        />
        <FormInput
          label="Default notes (optional)"
          value={form.defaultNotes}
          onChangeText={(v) => setForm({ ...form, defaultNotes: v })}
        />
        <View style={styles.row}>
          <PrimaryButton title={form.editId ? "Update" : "Add exercise"} onPress={save} />
          {form.editId ? (
            <GhostButton title="Cancel" onPress={() => setForm(emptyForm)} />
          ) : null}
        </View>
      </View>

      <View style={styles.list}>
        {exercises.map((ex) => (
          <View key={ex.id} style={styles.listRow}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>{ex.name}</Text>
            <MutedText>{ex.muscleGroup}{ex.equipment ? ` · ${ex.equipment}` : ""}</MutedText>
            <View style={styles.row}>
              <GhostButton title="Edit" onPress={() => startEdit(ex)} />
              <GhostButton title="Delete" onPress={() => remove(ex)} />
            </View>
          </View>
        ))}
      </View>
      {hint ? <MutedText error>{hint}</MutedText> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { marginTop: 12, gap: 8 },
  label: { fontSize: 13, fontWeight: "600" },
  picker: { borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  list: { marginTop: 12, gap: 10 },
  listRow: { gap: 4 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});

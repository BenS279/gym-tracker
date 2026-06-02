import React, { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Picker } from "@react-native-picker/picker";
import { FormInput } from "./FormInput";
import { MutedText } from "./MutedText";
import { PrimaryButton } from "./PrimaryButton";
import {
  submitExerciseForApproval,
} from "../lib/exerciseSearch";
import type { Exercise } from "../lib/workout";
import { MUSCLE_GROUPS } from "../lib/workout";
import { useColors } from "../theme/ThemeContext";

interface ManualExerciseSubmitFormProps {
  initialName?: string;
  compact?: boolean;
  onSubmitted: (message: string, exercise?: Exercise) => void;
  onCancel?: () => void;
}

export function ManualExerciseSubmitForm({
  initialName = "",
  compact = false,
  onSubmitted,
  onCancel,
}: ManualExerciseSubmitFormProps) {
  const colors = useColors();
  const [name, setName] = useState(initialName);
  const [muscleGroup, setMuscleGroup] = useState<string>(MUSCLE_GROUPS[0]);
  const [equipment, setEquipment] = useState("");
  const [defaultNotes, setDefaultNotes] = useState("");
  const [isBodyweight, setIsBodyweight] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter an exercise name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const data = await submitExerciseForApproval({
        name: trimmed,
        muscleGroup,
        equipment: equipment.trim() || null,
        defaultNotes: defaultNotes.trim() || null,
        isBodyweight,
      });
      onSubmitted(
        data.message ??
          "Exercise saved for your program. It will appear for everyone after admin approval.",
        data.exercise
      );
      setName("");
      setEquipment("");
      setDefaultNotes("");
      setIsBodyweight(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit exercise.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.wrap, compact && styles.compact]}>
      <MutedText style={styles.lead}>
        Submit a missing exercise. You can use it in your program right away; admin approval adds it for everyone.
      </MutedText>
      <FormInput label="Exercise name" value={name} onChangeText={setName} placeholder="e.g. Incline dumbbell press" />
      <MutedText style={styles.fieldLabel}>Muscle group</MutedText>
      <View style={[styles.picker, { borderColor: colors.border }]}>
        <Picker
          selectedValue={muscleGroup}
          onValueChange={setMuscleGroup}
          dropdownIconColor={colors.text}
          style={{ color: colors.text }}
        >
          {MUSCLE_GROUPS.map((g) => (
            <Picker.Item key={g} label={g} value={g} />
          ))}
        </Picker>
      </View>
      <FormInput
        label="Equipment (optional)"
        value={equipment}
        onChangeText={setEquipment}
        placeholder="e.g. dumbbells, cable"
      />
      <FormInput
        label="Default notes (optional)"
        value={defaultNotes}
        onChangeText={setDefaultNotes}
        placeholder="e.g. pause at bottom"
      />
      <View style={styles.switchRow}>
        <Text style={{ color: colors.text }}>Bodyweight exercise</Text>
        <Switch
          value={isBodyweight}
          onValueChange={setIsBodyweight}
          trackColor={{ false: colors.border, true: colors.accent }}
        />
      </View>
      {error ? <MutedText error>{error}</MutedText> : null}
      <View style={styles.actions}>
        <PrimaryButton title="Submit exercise" onPress={onSubmit} loading={saving} />
        {onCancel ? (
          <Pressable onPress={onCancel} style={styles.cancel}>
            <Text style={{ color: colors.muted }}>Cancel</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginTop: 8 },
  compact: { padding: 10, borderRadius: 12, gap: 8 },
  lead: { lineHeight: 18 },
  fieldLabel: { fontWeight: "600", marginBottom: -4 },
  picker: { borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  actions: { gap: 8 },
  cancel: { alignSelf: "center", paddingVertical: 6 },
});

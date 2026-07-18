import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { InlineExerciseField } from "../InlineExerciseField";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SectionTitle } from "../SectionTitle";
import type { Exercise } from "../../lib/workout";
import { useColors } from "../../theme/ThemeContext";

type Step = "pick" | "scope";

interface ReplaceExerciseModalProps {
  visible: boolean;
  currentExerciseName: string;
  busy?: boolean;
  error?: string;
  onConfirm: (exercise: Exercise, scope: "session" | "plan") => void;
  onCancel: () => void;
}

export function ReplaceExerciseModal({
  visible,
  currentExerciseName,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ReplaceExerciseModalProps) {
  const colors = useColors();
  const [step, setStep] = useState<Step>("pick");
  const [selected, setSelected] = useState<Exercise | null>(null);

  useEffect(() => {
    if (!visible) {
      setStep("pick");
      setSelected(null);
    }
  }, [visible]);

  const handleCancel = () => {
    if (busy) return;
    onCancel();
  };

  const handlePick = (exercise: Exercise) => {
    setSelected(exercise);
    setStep("scope");
  };

  const handleBack = () => {
    if (busy) return;
    setStep("pick");
    setSelected(null);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleCancel}>
      <Pressable style={styles.backdrop} onPress={handleCancel}>
        <Pressable
          style={[styles.body, { backgroundColor: colors.panel, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          {step === "pick" ? (
            <>
              <SectionTitle style={{ marginBottom: 0 }}>Replace exercise</SectionTitle>
              <MutedText style={styles.intro}>
                Search for a replacement or add a new exercise to the catalog.
              </MutedText>
              <MutedText style={styles.currentLabel}>
                Replacing: <Text style={{ color: colors.text, fontWeight: "600" }}>{currentExerciseName}</Text>
              </MutedText>

              <ScrollView
                style={styles.pickScroll}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled
              >
                <InlineExerciseField
                  exerciseName={currentExerciseName}
                  active
                  onActivate={() => {}}
                  onSelect={handlePick}
                  onClose={() => {}}
                />
              </ScrollView>

              {error ? <MutedText error style={styles.error}>{error}</MutedText> : null}

              <GhostButton title="Cancel" onPress={handleCancel} disabled={busy} style={styles.cancelBtn} />
            </>
          ) : (
            <>
              <SectionTitle style={{ marginBottom: 0 }}>Apply replacement?</SectionTitle>
              <MutedText style={styles.intro}>
                Replace <Text style={{ color: colors.text, fontWeight: "600" }}>{currentExerciseName}</Text> with{" "}
                <Text style={{ color: colors.text, fontWeight: "600" }}>{selected?.name}</Text>.
              </MutedText>

              <View style={styles.options}>
                <View style={[styles.optionBlock, { borderColor: colors.border }]}>
                  <Text style={[styles.optionTitle, { color: colors.text }]}>This workout only</Text>
                  <MutedText style={styles.optionDesc}>
                    Swap the exercise for the rest of this session. Your workout plan stays the same.
                  </MutedText>
                  <PrimaryButton
                    title="Replace for this workout"
                    onPress={() => selected && onConfirm(selected, "session")}
                    disabled={busy || !selected}
                    loading={busy}
                    style={styles.optionBtn}
                  />
                </View>

                <View style={[styles.optionBlock, { borderColor: colors.border }]}>
                  <Text style={[styles.optionTitle, { color: colors.text }]}>Whole workout plan</Text>
                  <MutedText style={styles.optionDesc}>
                    Update your plan so future workouts use the new exercise on this day.
                  </MutedText>
                  <GhostButton
                    title="Replace in plan"
                    onPress={() => selected && onConfirm(selected, "plan")}
                    disabled={busy || !selected}
                    style={styles.optionBtn}
                  />
                </View>
              </View>

              {error ? <MutedText error style={styles.error}>{error}</MutedText> : null}

              <GhostButton title="Back" onPress={handleBack} disabled={busy} style={styles.cancelBtn} />
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  body: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "88%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
  },
  intro: { marginTop: 10, lineHeight: 20 },
  currentLabel: { marginTop: 8, lineHeight: 20 },
  pickScroll: { marginTop: 14, maxHeight: 340 },
  options: { marginTop: 16, gap: 12 },
  optionBlock: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  optionTitle: { fontSize: 16, fontWeight: "700" },
  optionDesc: { fontSize: 13, lineHeight: 18 },
  optionBtn: { marginTop: 8, width: "100%" },
  error: { marginTop: 12 },
  cancelBtn: { marginTop: 14, width: "100%" },
});

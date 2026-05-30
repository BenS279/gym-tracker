import React from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SectionTitle } from "../SectionTitle";
import { useColors } from "../../theme/ThemeContext";

interface ExitWorkoutModalProps {
  visible: boolean;
  busyAction?: "complete" | "pause" | "delete" | null;
  error?: string;
  onComplete: () => void;
  onPause: () => void;
  onDelete: () => void;
  onCancel: () => void;
}

export function ExitWorkoutModal({
  visible,
  busyAction = null,
  error,
  onComplete,
  onPause,
  onDelete,
  onCancel,
}: ExitWorkoutModalProps) {
  const colors = useColors();
  const busy = busyAction != null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : onCancel}>
        <Pressable
          style={[styles.body, { backgroundColor: colors.panel, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          <SectionTitle style={{ marginBottom: 0 }}>Leave this workout?</SectionTitle>
          <MutedText style={styles.intro}>
            You have a workout in progress. Choose how you would like to continue.
          </MutedText>

          <View style={styles.options}>
            <View style={[styles.optionBlock, { borderColor: colors.border }]}>
              <Text style={[styles.optionTitle, { color: colors.text }]}>Mark as complete</Text>
              <MutedText style={styles.optionDesc}>
                Save your logged sets and add this session to your workout history.
              </MutedText>
              <PrimaryButton
                title="Mark as complete"
                onPress={onComplete}
                disabled={busy}
                loading={busyAction === "complete"}
                style={styles.optionBtn}
              />
            </View>

            <View style={[styles.optionBlock, { borderColor: colors.border }]}>
              <Text style={[styles.optionTitle, { color: colors.text }]}>Pause for now</Text>
              <MutedText style={styles.optionDesc}>
                Save your progress and resume later from Workout Programs.
              </MutedText>
              <GhostButton
                title="Pause and exit"
                onPress={onPause}
                disabled={busy}
                style={styles.optionBtn}
              />
            </View>

            <View style={[styles.optionBlock, styles.deleteBlock, { borderColor: colors.error }]}>
              <Text style={[styles.optionTitle, { color: colors.error }]}>Delete workout</Text>
              <MutedText style={styles.optionDesc}>
                Remove this session. Any sets logged in this workout will not be saved to history.
              </MutedText>
              <Pressable
                onPress={onDelete}
                disabled={busy}
                style={({ pressed }) => [
                  styles.deleteBtn,
                  {
                    borderColor: colors.error,
                    opacity: busy ? 0.5 : pressed ? 0.85 : 1,
                  },
                ]}
              >
                {busyAction === "delete" ? (
                  <ActivityIndicator color={colors.error} />
                ) : (
                  <Text style={[styles.deleteBtnText, { color: colors.error }]}>Delete workout</Text>
                )}
              </Pressable>
            </View>
          </View>

          {error ? <MutedText error style={styles.error}>{error}</MutedText> : null}

          <GhostButton title="Keep training" onPress={onCancel} disabled={busy} style={styles.cancelBtn} />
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
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
  },
  intro: { marginTop: 10, lineHeight: 20 },
  options: { marginTop: 16, gap: 12 },
  optionBlock: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  deleteBlock: { backgroundColor: "rgba(220, 38, 38, 0.04)" },
  optionTitle: { fontSize: 16, fontWeight: "700" },
  optionDesc: { fontSize: 13, lineHeight: 18 },
  optionBtn: { marginTop: 8, width: "100%" },
  deleteBtn: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  deleteBtnText: { fontSize: 15, fontWeight: "600" },
  error: { marginTop: 12 },
  cancelBtn: { marginTop: 14, width: "100%" },
});

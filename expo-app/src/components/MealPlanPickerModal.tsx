import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { MealPlanPickerOption } from "../lib/dailyNutritionLog";
import type { MealPlanDay } from "../lib/mealPlanDay";
import { MutedText } from "./MutedText";
import { useColors } from "../theme/ThemeContext";

interface MealPlanPickerModalProps {
  visible: boolean;
  options: MealPlanPickerOption[];
  targetPlan: MealPlanDay;
  mealSlotLabel?: string;
  onSelect: (option: MealPlanPickerOption) => void;
  onClose: () => void;
}

export function MealPlanPickerModal({
  visible,
  options,
  targetPlan,
  mealSlotLabel,
  onSelect,
  onClose,
}: MealPlanPickerModalProps) {
  const colors = useColors();
  const planLabel = targetPlan === "training" ? "Training day" : "Rest day";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.panel, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.title, { color: colors.text }]}>Add from meal plan</Text>
          {mealSlotLabel ? (
            <MutedText style={styles.subtitle}>Add to {mealSlotLabel}</MutedText>
          ) : null}
          <MutedText style={styles.hint}>{planLabel} plan meals for this date.</MutedText>

          {options.length === 0 ? (
            <View style={[styles.emptyBox, { borderColor: colors.border }]}>
              <MutedText>
                No meals in your {planLabel.toLowerCase()} plan yet. Add foods in Nutrition Plans
                first.
              </MutedText>
            </View>
          ) : (
            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {options.map((option) => (
                <Pressable
                  key={option.key}
                  onPress={() => onSelect(option)}
                  style={({ pressed }) => [
                    styles.row,
                    { borderColor: colors.border, backgroundColor: pressed ? colors.ghostBg : "transparent" },
                  ]}
                >
                  <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={2}>
                    {option.name}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.muted }]} numberOfLines={1}>
                    {option.summary}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          <Pressable
            onPress={onClose}
            style={[styles.closeBtn, { borderColor: colors.border }]}
            accessibilityRole="button"
            accessibilityLabel="Close meal plan picker"
          >
            <Text style={[styles.closeBtnText, { color: colors.text }]}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 20,
  },
  sheet: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    maxHeight: "80%",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 4,
  },
  subtitle: {
    marginBottom: 4,
  },
  hint: {
    marginBottom: 12,
    fontSize: 13,
    lineHeight: 18,
  },
  emptyBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
  },
  list: {
    maxHeight: 320,
    marginBottom: 12,
  },
  row: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    gap: 4,
  },
  rowName: {
    fontSize: 16,
    fontWeight: "600",
  },
  rowMeta: {
    fontSize: 13,
  },
  closeBtn: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  closeBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
});

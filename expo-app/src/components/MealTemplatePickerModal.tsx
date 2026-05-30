import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { MealTemplate } from "../lib/mealTemplates";
import { templateSummary } from "../lib/mealTemplates";
import { MutedText } from "./MutedText";
import { useColors } from "../theme/ThemeContext";

interface MealTemplatePickerModalProps {
  visible: boolean;
  templates: MealTemplate[];
  mealSlotLabel?: string;
  onSelect: (template: MealTemplate) => void;
  onClose: () => void;
}

export function MealTemplatePickerModal({
  visible,
  templates,
  mealSlotLabel,
  onSelect,
  onClose,
}: MealTemplatePickerModalProps) {
  const colors = useColors();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.panel, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.title, { color: colors.text }]}>Select from templates</Text>
          {mealSlotLabel ? (
            <MutedText style={styles.subtitle}>Apply to {mealSlotLabel}</MutedText>
          ) : null}
          <MutedText style={styles.hint}>
            Meals you save with ingredients are added here automatically.
          </MutedText>

          {templates.length === 0 ? (
            <View style={[styles.emptyBox, { borderColor: colors.border }]}>
              <MutedText>
                No templates yet. Build a meal, add ingredients, and tap Save — it will appear here.
              </MutedText>
            </View>
          ) : (
            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {templates.map((template) => (
                <Pressable
                  key={template.id}
                  onPress={() => onSelect(template)}
                  style={({ pressed }) => [
                    styles.row,
                    { borderColor: colors.border, backgroundColor: pressed ? colors.ghostBg : "transparent" },
                  ]}
                >
                  <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={2}>
                    {template.name}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.muted }]} numberOfLines={1}>
                    {templateSummary(template)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          <Pressable
            onPress={onClose}
            style={[styles.closeBtn, { borderColor: colors.border }]}
            accessibilityRole="button"
            accessibilityLabel="Close template picker"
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

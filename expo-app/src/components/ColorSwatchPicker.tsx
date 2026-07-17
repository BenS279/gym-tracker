import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { ThemeColorOption, isThemeColorOption, normalizeHex } from "../theme/colors";
import { useColors } from "../theme/ThemeContext";
import { MutedText } from "./MutedText";

interface ColorSwatchPickerProps {
  label: string;
  value: string;
  options: ThemeColorOption[];
  defaultPreview: string;
  onChange: (color: string) => void;
  allowCustom?: boolean;
}

function swatchFill(option: ThemeColorOption, defaultPreview: string): string {
  return option.color ? option.color : defaultPreview;
}

function checkColor(hex: string): string {
  const normalized = normalizeHex(hex);
  if (!normalized) return "#ffffff";
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? "#0b1020" : "#ffffff";
}

function isSelected(value: string, option: ThemeColorOption): boolean {
  return normalizeHex(value) === normalizeHex(option.color);
}

export function ColorSwatchPicker({
  label,
  value,
  options,
  defaultPreview,
  onChange,
  allowCustom = false,
}: ColorSwatchPickerProps) {
  const colors = useColors();
  const [customOpen, setCustomOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState("");
  const hasKnownSelection = isThemeColorOption(value, options);
  const customSelected = allowCustom && value && !hasKnownSelection;

  const applyCustom = () => {
    const normalized = normalizeHex(customDraft || value);
    if (normalized) {
      onChange(normalized);
      setCustomOpen(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <MutedText style={styles.label}>{label}</MutedText>
      <View style={styles.grid}>
        {options.map((option) => {
          const selected = isSelected(value, option);
          const fill = swatchFill(option, defaultPreview);
          const isDefault = option.color === "";

          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              onPress={() => {
                setCustomOpen(false);
                onChange(option.color);
              }}
              style={({ pressed }) => [
                styles.swatchOuter,
                selected && { borderColor: colors.accent, borderWidth: 2 },
                pressed && { opacity: 0.85 },
              ]}
            >
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: fill },
                  isDefault && styles.defaultSwatch,
                ]}
              >
                {selected ? (
                  <Ionicons name="checkmark" size={18} color={checkColor(fill)} />
                ) : null}
              </View>
              <MutedText style={styles.optionLabel} numberOfLines={1}>
                {option.label}
              </MutedText>
            </Pressable>
          );
        })}
        {allowCustom ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Custom colour"
            accessibilityState={{ selected: customSelected }}
            onPress={() => {
              setCustomDraft(value || "");
              setCustomOpen((open) => !open);
            }}
            style={({ pressed }) => [
              styles.swatchOuter,
              customSelected && { borderColor: colors.accent, borderWidth: 2 },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View
              style={[
                styles.swatch,
                customSelected
                  ? { backgroundColor: value }
                  : styles.customSwatch,
              ]}
            >
              {customSelected ? (
                <Ionicons name="checkmark" size={18} color={checkColor(value)} />
              ) : (
                <Ionicons name="color-palette-outline" size={18} color={colors.muted} />
              )}
            </View>
            <MutedText style={styles.optionLabel} numberOfLines={1}>
              Custom
            </MutedText>
          </Pressable>
        ) : null}
      </View>
      {allowCustom && customOpen ? (
        <View style={styles.customRow}>
          <TextInput
            style={[
              styles.customInput,
              {
                color: colors.text,
                borderColor: colors.border,
                backgroundColor: colors.inputBg,
              },
            ]}
            value={customDraft}
            onChangeText={setCustomDraft}
            placeholder="#8b5cf6"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={7}
          />
          <Pressable
            onPress={applyCustom}
            style={[styles.customApply, { backgroundColor: colors.accent }]}
            accessibilityRole="button"
            accessibilityLabel="Apply custom colour"
          >
            <Ionicons name="checkmark" size={20} color="#fff" />
          </Pressable>
        </View>
      ) : null}
      {customSelected && !customOpen ? (
        <MutedText style={styles.hint}>Custom colour active. Tap Custom to change it.</MutedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 12,
  },
  label: {
    marginBottom: 8,
    fontWeight: "600",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  swatchOuter: {
    width: 72,
    alignItems: "center",
    borderRadius: 14,
    padding: 6,
    borderWidth: 0,
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  defaultSwatch: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(127, 127, 127, 0.45)",
  },
  customSwatch: {
    borderWidth: 1,
    borderColor: "rgba(127, 127, 127, 0.35)",
    backgroundColor: "transparent",
  },
  optionLabel: {
    marginTop: 4,
    fontSize: 11,
    textAlign: "center",
  },
  customRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  customInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    minHeight: 44,
  },
  customApply: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  hint: {
    marginTop: 8,
    fontSize: 12,
  },
});

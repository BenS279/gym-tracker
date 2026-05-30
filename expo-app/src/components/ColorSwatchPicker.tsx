import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ThemeColorOption, isThemeColorOption, normalizeHex } from "../theme/colors";
import { useColors } from "../theme/ThemeContext";
import { MutedText } from "./MutedText";

interface ColorSwatchPickerProps {
  label: string;
  value: string;
  options: ThemeColorOption[];
  defaultPreview: string;
  onChange: (color: string) => void;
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
}: ColorSwatchPickerProps) {
  const colors = useColors();
  const hasKnownSelection = isThemeColorOption(value, options);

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
              onPress={() => onChange(option.color)}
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
      </View>
      {!hasKnownSelection && value ? (
        <MutedText style={styles.hint}>
          Saved custom colour is active. Pick a swatch below to replace it.
        </MutedText>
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
  optionLabel: {
    marginTop: 4,
    fontSize: 11,
    textAlign: "center",
  },
  hint: {
    marginTop: 8,
    fontSize: 12,
  },
});

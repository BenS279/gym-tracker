import React from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import type { FormField, FormValues } from "../lib/dailyFormConfig";
import { enabledFields } from "../lib/dailyFormConfig";
import { useColors } from "../theme/ThemeContext";
import { GhostButton } from "./GhostButton";
import { MutedText } from "./MutedText";

interface CheckInFieldsProps {
  fields: FormField[];
  values: FormValues;
  onChange: (key: string, value: string | number | boolean | null) => void;
}

function allowsDecimalInput(field: FormField): boolean {
  return field.inputMode === "decimal";
}

function sanitizeNumberInput(text: string, decimal: boolean): string {
  if (!text) return "";
  if (decimal) {
    const cleaned = text.replace(/[^\d.]/g, "");
    const dot = cleaned.indexOf(".");
    if (dot === -1) return cleaned;
    return cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, "");
  }
  return text.replace(/\D/g, "");
}

function parseNumberInput(text: string): number | string | null {
  if (text === "" || text === ".") return null;
  // Keep "83." in state so the user can type the next digit (e.g. 83.4).
  if (/^\d+\.$/.test(text)) return text;
  const num = Number(text);
  return Number.isFinite(num) ? num : null;
}

function numberKeyboardType(field: FormField): "decimal-pad" | "number-pad" {
  return allowsDecimalInput(field) ? "decimal-pad" : "number-pad";
}

function numberInputMode(field: FormField): "decimal" | "numeric" {
  return allowsDecimalInput(field) ? "decimal" : "numeric";
}

export function CheckInFields({ fields, values, onChange }: CheckInFieldsProps) {
  const colors = useColors();
  const active = enabledFields(fields);

  return (
    <View style={styles.wrap}>
      {active.map((field) => {
        if (field.type === "scale") {
          const selected =
            values[field.key] != null && values[field.key] !== ""
              ? Number(values[field.key])
              : null;

          return (
            <View key={field.key} style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>{field.label}</Text>
              <View style={styles.scaleRow}>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <GhostButton
                    key={n}
                    title={String(n)}
                    active={selected === n}
                    onPress={() => onChange(field.key, n)}
                    style={styles.scaleBtn}
                    textStyle={styles.scaleBtnText}
                  />
                ))}
              </View>
            </View>
          );
        }

        if (field.type === "toggle") {
          const val = values[field.key];
          const toggleVal = val === true ? "yes" : val === false ? "no" : "";
          const hint =
            toggleVal === "yes"
              ? field.yesText || ""
              : toggleVal === "no"
                ? field.noText || ""
                : "";

          return (
            <View key={field.key} style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>{field.label}</Text>
              <View style={styles.toggleRow}>
                <GhostButton
                  title="Yes"
                  active={toggleVal === "yes"}
                  onPress={() => onChange(field.key, true)}
                  style={styles.toggleBtn}
                />
                <GhostButton
                  title="No"
                  active={toggleVal === "no"}
                  onPress={() => onChange(field.key, false)}
                  style={styles.toggleBtn}
                />
              </View>
              {hint ? <MutedText>{hint}</MutedText> : null}
            </View>
          );
        }

        if (field.type === "textarea") {
          return (
            <View key={field.key} style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>{field.label}</Text>
              <TextInput
                style={[
                  styles.textarea,
                  {
                    color: colors.text,
                    backgroundColor: colors.inputBg,
                    borderColor: colors.border,
                  },
                ]}
                multiline
                numberOfLines={4}
                placeholder={field.placeholder}
                placeholderTextColor={colors.muted}
                maxLength={field.maxLength ?? 500}
                value={values[field.key] != null ? String(values[field.key]) : ""}
                onChangeText={(text) => onChange(field.key, text === "" ? null : text)}
              />
            </View>
          );
        }

        return (
          <View key={field.key} style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>{field.label}</Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                },
              ]}
              keyboardType={field.type === "number" ? numberKeyboardType(field) : "default"}
              inputMode={field.type === "number" ? numberInputMode(field) : undefined}
              placeholder={field.placeholder}
              placeholderTextColor={colors.muted}
              maxLength={field.maxLength}
              value={
                values[field.key] != null && values[field.key] !== ""
                  ? String(values[field.key])
                  : ""
              }
              onChangeText={(text) => {
                if (field.type === "number") {
                  const sanitized = sanitizeNumberInput(text, allowsDecimalInput(field));
                  onChange(field.key, parseNumberInput(sanitized));
                } else {
                  onChange(field.key, text === "" ? null : text);
                }
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
  },
  textarea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: "top",
  },
  toggleRow: {
    flexDirection: "row",
    gap: 8,
  },
  toggleBtn: {
    flex: 1,
  },
  scaleRow: {
    flexDirection: "row",
    gap: 4,
    width: "100%",
  },
  scaleBtn: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 2,
    paddingVertical: 10,
    minHeight: 40,
  },
  scaleBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
});

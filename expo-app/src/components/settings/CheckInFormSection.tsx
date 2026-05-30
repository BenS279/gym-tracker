import React, { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";
import { Picker } from "@react-native-picker/picker";
import { apiFetch } from "../../api/client";
import {
  createCustomField,
  FIELD_INPUT_TYPES,
  FIELD_TYPE_LABELS,
  fieldMetaForType,
  FormField,
  getDefaultFields,
  isCustomField,
  isValidFieldType,
  loadConfig,
  MAX_CUSTOM_FIELDS,
  normalizeFields,
} from "../../lib/dailyFormConfig";
import { Card } from "../Card";
import { FormInput } from "../FormInput";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SettingsSectionHeader } from "../SettingsSectionHeader";
import {
  isSettingsWebTable,
  settingsTdStyle,
  SettingsWebTable,
  webInputStyle,
} from "./SettingsWebTable";
import { useColors, useTheme } from "../../theme/ThemeContext";

interface CheckInFormSectionProps {
  onSaved: (message: string) => void;
}

function fieldShowsPlaceholder(type: FormField["type"]): boolean {
  return type === "text" || type === "textarea" || type === "number";
}

function applyTypeChange(field: FormField, type: FormField["type"]): FormField {
  const meta = fieldMetaForType(type, field.key, field);
  return {
    ...field,
    type,
    showAvg: meta.showAvg ?? field.showAvg,
    avgFormat: meta.avgFormat ?? field.avgFormat,
    inputMode: meta.inputMode,
    min: meta.min,
    max: meta.max,
    step: meta.step,
    maxLength: meta.maxLength,
    yesText: meta.yesText ?? field.yesText,
    noText: meta.noText ?? field.noText,
  };
}

export function CheckInFormSection({ onSaved }: CheckInFormSectionProps) {
  const colors = useColors();
  const { settings } = useTheme();
  const useWebTable = isSettingsWebTable();
  const [fields, setFields] = useState<FormField[]>([]);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setFields(await loadConfig());
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load form.");
      setHintError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateField = (index: number, patch: Partial<FormField>) => {
    setFields((prev) => {
      const next = prev.slice();
      const current = next[index];
      if (!current) return prev;
      if (patch.type && isValidFieldType(patch.type) && patch.type !== current.type) {
        next[index] = applyTypeChange({ ...current, ...patch }, patch.type);
      } else {
        next[index] = { ...current, ...patch };
      }
      return next;
    });
  };

  const moveField = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    const copy = fields.slice();
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setFields(copy.map((field, order) => ({ ...field, order })));
  };

  const deleteField = (index: number) => {
    const field = fields[index];
    if (!field) return;
    Alert.alert(
      "Remove field?",
      `Remove "${field.label}" from the daily check in form? Tap Save form to apply.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            setFields((prev) =>
              prev.filter((_, i) => i !== index).map((f, order) => ({ ...f, order }))
            );
            setHint("Field removed. Tap Save form to apply.");
            setHintError(false);
          },
        },
      ]
    );
  };

  const addField = () => {
    const customCount = fields.filter(isCustomField).length;
    if (customCount >= MAX_CUSTOM_FIELDS) {
      setHint(`Maximum of ${MAX_CUSTOM_FIELDS} custom fields.`);
      setHintError(true);
      return;
    }
    const existingKeys = new Set(fields.map((f) => f.key));
    setFields((prev) => [
      ...prev,
      createCustomField({ label: "New field", type: "text" }, existingKeys),
    ]);
    setHint("New field added. Set its label and type, then Save form.");
    setHintError(false);
  };

  const resetDefaults = () => {
    setFields(getDefaultFields());
    setHint("Reset to defaults. Tap Save form to apply.");
    setHintError(false);
  };

  const save = async () => {
    setSaving(true);
    setHint("");
    try {
      const payload = fields.map((field) => {
        const item: Record<string, unknown> = {
          key: field.key,
          type: field.type,
          label: String(field.label || "").trim(),
          placeholder: String(field.placeholder || ""),
          enabled: field.enabled !== false,
          order: field.order,
        };
        if (isCustomField(field)) item.custom = true;
        return item;
      });
      const data = await apiFetch<{ fields: unknown }>("/check-in-form.php", {
        method: "POST",
        body: { fields: payload },
      });
      setFields(normalizeFields(data.fields));
      onSaved("Form saved.");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save form.");
      setHintError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <SettingsSectionHeader
        title="Daily check in form"
        actions={
          <>
            <GhostButton title="Add field" onPress={addField} />
            <GhostButton title="Reset defaults" onPress={resetDefaults} />
            <PrimaryButton title="Save form" onPress={save} loading={saving} />
          </>
        }
      />
      <MutedText style={{ marginTop: 8 }}>
        Customise field labels, input types, placeholders, visibility, and order. Changes
        apply to Daily Check in and Weekly Habits.
      </MutedText>

      {useWebTable ? (
        <SettingsWebTable headers={["Label", "Input type", "Placeholder", "Show", "Order"]}>
          {fields.map((field, idx) => (
            <tr key={field.key}>
              <td style={settingsTdStyle(colors, settings.mode)}>
                <input
                  className="input"
                  value={field.label}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField(idx, { label: e.target.value })
                  }
                  style={webInputStyle(colors)}
                />
              </td>
              <td style={settingsTdStyle(colors, settings.mode)}>
                <select
                  value={field.type}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                    updateField(idx, { type: e.target.value as FormField["type"] })
                  }
                  style={webInputStyle(colors)}
                >
                  {FIELD_INPUT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {FIELD_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </td>
              <td style={settingsTdStyle(colors, settings.mode)}>
                {fieldShowsPlaceholder(field.type) ? (
                  <input
                    className="input"
                    value={field.placeholder || ""}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      updateField(idx, { placeholder: e.target.value })
                    }
                    style={webInputStyle(colors)}
                  />
                ) : (
                  "—"
                )}
              </td>
              <td style={settingsTdStyle(colors, settings.mode)}>
                <input
                  type="checkbox"
                  checked={field.enabled}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField(idx, { enabled: e.target.checked })
                  }
                />
              </td>
              <td style={settingsTdStyle(colors, settings.mode)}>
                <View style={styles.rowActions}>
                  <GhostButton title="Up" disabled={idx === 0} onPress={() => moveField(idx, -1)} />
                  <GhostButton
                    title="Down"
                    disabled={idx === fields.length - 1}
                    onPress={() => moveField(idx, 1)}
                  />
                  {isCustomField(field) ? (
                    <GhostButton title="Delete" onPress={() => deleteField(idx)} />
                  ) : null}
                </View>
              </td>
            </tr>
          ))}
        </SettingsWebTable>
      ) : (
        <View style={styles.list}>
          {fields.map((field, idx) => (
            <View
              key={field.key}
              style={[styles.fieldCard, { borderColor: colors.border, backgroundColor: colors.panel2 }]}
            >
              <FormInput
                label="Label"
                value={field.label}
                onChangeText={(v) => updateField(idx, { label: v })}
              />
              <View style={styles.pickerWrap}>
                <Text style={[styles.pickerLabel, { color: colors.muted }]}>Input type</Text>
                <View style={[styles.picker, { borderColor: colors.border }]}>
                  <Picker
                    selectedValue={field.type}
                    onValueChange={(v) => updateField(idx, { type: v as FormField["type"] })}
                    dropdownIconColor={colors.text}
                    style={{ color: colors.text }}
                  >
                    {FIELD_INPUT_TYPES.map((t) => (
                      <Picker.Item key={t} label={FIELD_TYPE_LABELS[t]} value={t} />
                    ))}
                  </Picker>
                </View>
              </View>
              {fieldShowsPlaceholder(field.type) ? (
                <FormInput
                  label="Placeholder"
                  value={field.placeholder || ""}
                  onChangeText={(v) => updateField(idx, { placeholder: v })}
                />
              ) : null}
              <View style={styles.toggleRow}>
                <Text style={[styles.toggleLabel, { color: colors.text }]}>Show on form</Text>
                <Switch
                  value={field.enabled}
                  onValueChange={(v) => updateField(idx, { enabled: v })}
                  trackColor={{ false: colors.border, true: colors.accent }}
                />
              </View>
              <View style={styles.rowActions}>
                <GhostButton title="Up" disabled={idx === 0} onPress={() => moveField(idx, -1)} />
                <GhostButton
                  title="Down"
                  disabled={idx === fields.length - 1}
                  onPress={() => moveField(idx, 1)}
                />
                {isCustomField(field) ? (
                  <GhostButton title="Delete" onPress={() => deleteField(idx)} />
                ) : null}
              </View>
            </View>
          ))}
        </View>
      )}

      {hint ? <MutedText error={hintError} style={{ marginTop: 10 }}>{hint}</MutedText> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 12, gap: 10 },
  fieldCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toggleLabel: { fontSize: 15 },
  rowActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pickerWrap: { gap: 6 },
  pickerLabel: { fontSize: 13, fontWeight: "600" },
  picker: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
});

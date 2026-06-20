import React, { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { apiFetch } from "../../api/client";
import { confirmAction } from "../../lib/confirm";
import { Card } from "../Card";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SettingsSectionHeader } from "../SettingsSectionHeader";
import { useColors } from "../../theme/ThemeContext";

interface Supplement {
  name: string;
  dosage: string;
  whenToTake: string;
}

interface SupplementsEditorSectionProps {
  onSaved: (message: string) => void;
}

const COL_FLEX = {
  name: 1.55,
  dosage: 1,
  when: 1.15,
  action: 0.45,
} as const;

function normalizeSupplements(raw: unknown): Supplement[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => ({
    name: String((item as Supplement)?.name || "").trim(),
    dosage: String((item as Supplement)?.dosage || "").trim(),
    whenToTake: String((item as Supplement)?.whenToTake || "").trim(),
  }));
}

function SupplementCellInput({
  value,
  placeholder,
  onChangeText,
  compact,
}: {
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  compact: boolean;
}) {
  const colors = useColors();
  return (
    <TextInput
      value={value}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      onChangeText={onChangeText}
      autoCorrect={false}
      style={[
        styles.cellInput,
        compact ? styles.cellInputCompact : null,
        {
          color: colors.text,
          backgroundColor: colors.inputBg,
          borderColor: colors.border,
        },
      ]}
    />
  );
}

export function SupplementsEditorSection({ onSaved }: SupplementsEditorSectionProps) {
  const colors = useColors();
  const { width: screenWidth } = useWindowDimensions();
  const compact = screenWidth < 420;
  const [items, setItems] = useState<Supplement[]>([]);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ supplements: unknown }>("/supplements.php");
      setItems(normalizeSupplements(data.supplements));
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load supplements.");
      setHintError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateItem = (index: number, patch: Partial<Supplement>) => {
    setItems((prev) => {
      const next = prev.slice();
      next[index] = { ...next[index], ...patch };
      return next;
    });
  };

  const addItem = () => {
    setItems((prev) => [...prev, { name: "", dosage: "", whenToTake: "" }]);
  };

  const deleteItem = (index: number) => {
    const label = items[index]?.name?.trim() || "this supplement";
    confirmAction(
      "Delete supplement?",
      `Are you sure you want to delete ${label}?`,
      () => setItems((prev) => prev.filter((_, i) => i !== index)),
      { confirmLabel: "Delete" }
    );
  };

  const save = async () => {
    setSaving(true);
    setHint("");
    try {
      const cleaned = items
        .map((s) => ({
          name: s.name.trim(),
          dosage: s.dosage.trim(),
          whenToTake: s.whenToTake.trim(),
        }))
        .filter((s) => s.name);
      const data = await apiFetch<{ supplements: unknown }>("/supplements.php", {
        method: "POST",
        body: { supplements: cleaned },
      });
      setItems(normalizeSupplements(data.supplements));
      onSaved("Supplements saved.");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save supplements.");
      setHintError(true);
    } finally {
      setSaving(false);
    }
  };

  const headFontSize = compact ? 10 : 11;

  return (
    <Card>
      <SettingsSectionHeader
        title="Supplements"
        actions={
          <>
            <GhostButton title="Add supplement" onPress={addItem} />
            <PrimaryButton title="Save supplements" onPress={save} loading={saving} />
          </>
        }
      />

      {items.length === 0 ? (
        <MutedText style={{ marginTop: 12 }}>No supplements yet. Tap Add supplement.</MutedText>
      ) : (
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHead]}>
            <Text style={[styles.colName, styles.headCell, { color: colors.muted, fontSize: headFontSize }]}>
              {compact ? "Name" : "Supplement"}
            </Text>
            <Text style={[styles.colDosage, styles.headCell, { color: colors.muted, fontSize: headFontSize }]}>
              Dosage
            </Text>
            <Text style={[styles.colWhen, styles.headCell, { color: colors.muted, fontSize: headFontSize }]}>
              {compact ? "When" : "When to take"}
            </Text>
            <View style={styles.colAction} />
          </View>

          {items.map((item, idx) => (
            <View key={idx} style={[styles.tableRow, { borderColor: colors.border }]}>
              <View style={styles.colName}>
                <SupplementCellInput
                  value={item.name}
                  placeholder="Name"
                  onChangeText={(v) => updateItem(idx, { name: v })}
                  compact={compact}
                />
              </View>
              <View style={styles.colDosage}>
                <SupplementCellInput
                  value={item.dosage}
                  placeholder={compact ? "Dose" : "Dosage"}
                  onChangeText={(v) => updateItem(idx, { dosage: v })}
                  compact={compact}
                />
              </View>
              <View style={styles.colWhen}>
                <SupplementCellInput
                  value={item.whenToTake}
                  placeholder={compact ? "When" : "When to take"}
                  onChangeText={(v) => updateItem(idx, { whenToTake: v })}
                  compact={compact}
                />
              </View>
              <View style={styles.colAction}>
                <Pressable
                  onPress={() => deleteItem(idx)}
                  accessibilityRole="button"
                  accessibilityLabel="Delete supplement"
                  style={({ pressed }) => [
                    styles.deleteBtn,
                    { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={{ color: colors.error, fontSize: compact ? 16 : 18, fontWeight: "700" }}>×</Text>
                </Pressable>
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
  table: { marginTop: 12, width: "100%" },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableHead: {
    borderBottomWidth: 1,
    paddingBottom: 8,
    alignItems: "flex-end",
  },
  headCell: {
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  colName: { flex: COL_FLEX.name, minWidth: 0 },
  colDosage: { flex: COL_FLEX.dosage, minWidth: 0 },
  colWhen: { flex: COL_FLEX.when, minWidth: 0 },
  colAction: {
    flex: COL_FLEX.action,
    minWidth: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  cellInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    minWidth: 0,
    width: "100%",
  },
  cellInputCompact: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 13,
    borderRadius: 8,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

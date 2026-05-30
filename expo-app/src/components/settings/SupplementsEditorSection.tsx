import React, { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { apiFetch } from "../../api/client";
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

interface Supplement {
  name: string;
  dosage: string;
  whenToTake: string;
}

interface SupplementsEditorSectionProps {
  onSaved: (message: string) => void;
}

function normalizeSupplements(raw: unknown): Supplement[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => ({
    name: String((item as Supplement)?.name || "").trim(),
    dosage: String((item as Supplement)?.dosage || "").trim(),
    whenToTake: String((item as Supplement)?.whenToTake || "").trim(),
  }));
}

export function SupplementsEditorSection({ onSaved }: SupplementsEditorSectionProps) {
  const colors = useColors();
  const { settings } = useTheme();
  const useWebTable = isSettingsWebTable();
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
    Alert.alert("Delete supplement?", `Are you sure you want to delete ${label}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => setItems((prev) => prev.filter((_, i) => i !== index)),
      },
    ]);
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
      ) : useWebTable ? (
        <SettingsWebTable headers={["Supplement", "Dosage", "When to take", ""]}>
          {items.map((item, idx) => (
            <tr key={idx}>
              <td style={settingsTdStyle(colors, settings.mode)}>
                <input
                  className="input"
                  value={item.name}
                  placeholder="Name"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateItem(idx, { name: e.target.value })
                  }
                  style={webInputStyle(colors)}
                />
              </td>
              <td style={settingsTdStyle(colors, settings.mode)}>
                <input
                  className="input"
                  value={item.dosage}
                  placeholder="Dosage"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateItem(idx, { dosage: e.target.value })
                  }
                  style={webInputStyle(colors)}
                />
              </td>
              <td style={settingsTdStyle(colors, settings.mode)}>
                <input
                  className="input"
                  value={item.whenToTake}
                  placeholder="When to take"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateItem(idx, { whenToTake: e.target.value })
                  }
                  style={webInputStyle(colors)}
                />
              </td>
              <td style={settingsTdStyle(colors, settings.mode)}>
                <GhostButton title="Delete" onPress={() => deleteItem(idx)} />
              </td>
            </tr>
          ))}
        </SettingsWebTable>
      ) : (
        <View style={styles.list}>
          {items.map((item, idx) => (
            <View key={idx} style={styles.row}>
              <FormInput
                label="Supplement"
                value={item.name}
                onChangeText={(v) => updateItem(idx, { name: v })}
                placeholder="Name"
              />
              <FormInput
                label="Dosage"
                value={item.dosage}
                onChangeText={(v) => updateItem(idx, { dosage: v })}
                placeholder="Dosage"
              />
              <FormInput
                label="When to take"
                value={item.whenToTake}
                onChangeText={(v) => updateItem(idx, { whenToTake: v })}
                placeholder="When to take"
              />
              <GhostButton title="Delete" onPress={() => deleteItem(idx)} />
            </View>
          ))}
        </View>
      )}

      {hint ? <MutedText error={hintError} style={{ marginTop: 10 }}>{hint}</MutedText> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 12, gap: 12 },
  row: { gap: 8 },
});

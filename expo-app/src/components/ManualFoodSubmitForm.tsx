import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { apiFetch } from "../api/client";
import { apiIngredientToCatalogItem } from "../lib/foodSearch";
import type { IngredientCatalogItem } from "../lib/mealMacros";
import { formatMacrosPerItemLine } from "../lib/ingredientServings";
import { FormInput } from "./FormInput";
import { MutedText } from "./MutedText";
import { PrimaryButton } from "./PrimaryButton";
import { useColors } from "../theme/ThemeContext";

interface ManualFoodSubmitFormProps {
  initialName?: string;
  compact?: boolean;
  onSubmitted: (message: string, ingredient?: IngredientCatalogItem) => void;
  onCancel?: () => void;
}

export function ManualFoodSubmitForm({
  initialName = "",
  compact = false,
  onSubmitted,
  onCancel,
}: ManualFoodSubmitFormProps) {
  const colors = useColors();
  const [name, setName] = useState(initialName);
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [trackAsItem, setTrackAsItem] = useState(false);
  const [gramsPerItem, setGramsPerItem] = useState("");
  const [itemLabel, setItemLabel] = useState("item");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const perItemPreview = useMemo(() => {
    if (!trackAsItem || !name.trim()) return null;
    const g = Number(gramsPerItem);
    if (!Number.isFinite(g) || g <= 0) return null;
    const k = Number(kcal);
    const p = Number(protein);
    const c = Number(carbs);
    const f = Number(fat);
    if (![k, p, c, f].every((n) => Number.isFinite(n) && n >= 0)) return null;
    return formatMacrosPerItemLine({
      name,
      trackMode: "items",
      gramsPerItem: g,
      itemLabel: itemLabel.trim() || "item",
      kcalPer100g: k,
      proteinPer100g: p,
      carbsPer100g: c,
      fatPer100g: f,
    });
  }, [name, trackAsItem, gramsPerItem, itemLabel, kcal, protein, carbs, fat]);

  async function onSubmit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a food name.");
      return;
    }
    if (trackAsItem) {
      const g = Number(gramsPerItem);
      if (!Number.isFinite(g) || g <= 0) {
        setError("Enter grams per item when tracking by individual items.");
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      const body: Record<string, unknown> = {
        name: trimmed,
        kcalPer100g: Number(kcal) || 0,
        proteinPer100g: Number(protein) || 0,
        carbsPer100g: Number(carbs) || 0,
        fatPer100g: Number(fat) || 0,
        trackMode: trackAsItem ? "items" : "grams",
      };
      if (trackAsItem) {
        body.gramsPerItem = Number(gramsPerItem);
        body.itemLabel = itemLabel.trim() || "item";
      }
      const data = await apiFetch<{
        message?: string;
        ingredient?: unknown;
      }>("/ingredients.php/submit", {
        method: "POST",
        body,
      });
      const ingredient = apiIngredientToCatalogItem(data.ingredient);
      onSubmitted(
        data.message ??
          "Food saved for your meals. It will appear for everyone after admin approval.",
        ingredient ?? undefined
      );
      setName("");
      setKcal("");
      setProtein("");
      setCarbs("");
      setFat("");
      setTrackAsItem(false);
      setGramsPerItem("");
      setItemLabel("item");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit food.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact, { borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.text }]}>Can't find it? Add it yourself</Text>
      <MutedText>
        Enter the details below. You can add it to your meal plan straight away. Everyone else will see it after admin approval.
      </MutedText>

      <FormInput label="Food name" value={name} onChangeText={setName} placeholder="e.g. Skimmed milk" />

      <MutedText>Macros per 100g (used for meal calculations)</MutedText>
      <View style={styles.macroRow}>
        <FormInput label="Cal" value={kcal} onChangeText={setKcal} keyboardType="decimal-pad" containerStyle={styles.macroCell} />
        <FormInput label="Protein" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" containerStyle={styles.macroCell} />
        <FormInput label="Carbs" value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" containerStyle={styles.macroCell} />
        <FormInput label="Fat" value={fat} onChangeText={setFat} keyboardType="decimal-pad" containerStyle={styles.macroCell} />
      </View>

      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={[styles.switchLabel, { color: colors.text }]}>Track as individual items</Text>
          <MutedText>Turn on for foods you count as pieces (e.g. 1 bar, 1 cake) instead of weighing grams.</MutedText>
        </View>
        <Switch
          value={trackAsItem}
          onValueChange={setTrackAsItem}
          trackColor={{ false: colors.border, true: colors.accent }}
        />
      </View>

      {trackAsItem ? (
        <View style={styles.itemHint}>
          <FormInput
            label="Grams per item"
            value={gramsPerItem}
            onChangeText={setGramsPerItem}
            keyboardType="decimal-pad"
            placeholder="e.g. 36"
          />
          <FormInput
            label="Item label"
            value={itemLabel}
            onChangeText={setItemLabel}
            placeholder="bar, pot, slice…"
          />
          {perItemPreview ? <MutedText>{perItemPreview}</MutedText> : (
            <MutedText>Enter macros per 100g and grams per item to preview calories per item.</MutedText>
          )}
        </View>
      ) : (
        <MutedText>This food will be added to meals by grams (per 100g).</MutedText>
      )}

      {error ? <MutedText error>{error}</MutedText> : null}

      <View style={styles.actions}>
        <PrimaryButton title="Submit for approval" onPress={() => void onSubmit()} loading={saving} />
        {onCancel ? (
          <Pressable onPress={onCancel} style={styles.cancelBtn}>
            <Text style={{ color: colors.muted, fontWeight: "600" }}>Cancel</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  wrapCompact: { marginTop: 4 },
  title: { fontSize: 14, fontWeight: "700" },
  macroRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  macroCell: { flex: 1, minWidth: 72 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  switchText: { flex: 1, gap: 2 },
  switchLabel: { fontSize: 14, fontWeight: "600" },
  itemHint: { gap: 4 },
  actions: { gap: 8, marginTop: 4 },
  cancelBtn: { alignSelf: "center", paddingVertical: 6 },
});

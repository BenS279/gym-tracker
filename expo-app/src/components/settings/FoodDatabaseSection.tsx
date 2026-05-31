import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Picker } from "@react-native-picker/picker";
import { apiFetch } from "../../api/client";
import { confirmAction } from "../../lib/confirm";
import {
  formatAutoServingHint,
  inferTrackModeFromName,
  resolveItemServingForSave,
} from "../../lib/inferIngredientServing";
import { apiIngredientToCatalogItem } from "../../lib/foodSearch";
import { formatMacrosPerItemLine, normalizeIngredient } from "../../lib/ingredientServings";
import { Card } from "../Card";
import { FormInput } from "../FormInput";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SettingsSectionHeader } from "../SettingsSectionHeader";
import { UkFoodRegisterPanel } from "./UkFoodRegisterPanel";
import { useColors } from "../../theme/ThemeContext";

interface Food {
  id: number;
  name: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  trackMode?: "grams" | "items";
  gramsPerItem?: number | null;
  itemLabel?: string | null;
  kcalPerItem?: number;
  proteinPerItem?: number;
  carbsPerItem?: number;
  fatPerItem?: number;
}

interface FoodDatabaseSectionProps {
  onSaved: (message: string, title?: string) => void;
}

type MacroCategory = "carbs" | "protein" | "fat";

const MACRO_SECTIONS: { key: MacroCategory; title: string }[] = [
  { key: "carbs", title: "Carbs" },
  { key: "protein", title: "Proteins" },
  { key: "fat", title: "Fats" },
];

const DEFAULT_EXPANDED: Record<MacroCategory, boolean> = {
  carbs: false,
  protein: false,
  fat: false,
};

function dominantMacroCategory(food: Food): MacroCategory {
  const protein = Number(food.proteinPer100g) || 0;
  const carbs = Number(food.carbsPer100g) || 0;
  const fat = Number(food.fatPer100g) || 0;

  if (protein >= carbs && protein >= fat) return "protein";
  if (carbs >= protein && carbs >= fat) return "carbs";
  return "fat";
}

function groupFoodsByMacro(foods: Food[]): Record<MacroCategory, Food[]> {
  const groups: Record<MacroCategory, Food[]> = { carbs: [], protein: [], fat: [] };
  for (const food of foods) {
    groups[dominantMacroCategory(food)].push(food);
  }
  for (const section of MACRO_SECTIONS) {
    groups[section.key].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }
  return groups;
}

function formatMeasureBadge(food: Food): string {
  const serving = normalizeIngredient(food);
  if (serving.trackMode !== "items") return "per 100g";
  const label = serving.itemLabel || "item";
  return `${serving.gramsPerItem}g/${label}`;
}

function formatMacroLine(food: Food): string {
  const perItem = formatMacrosPerItemLine(food);
  if (perItem) return perItem;
  return `${Number(food.kcalPer100g).toFixed(0)} cal · P ${Number(food.proteinPer100g).toFixed(1)} · C ${Number(food.carbsPer100g).toFixed(1)} · F ${Number(food.fatPer100g).toFixed(1)} per 100g`;
}

const emptyForm = {
  editId: "",
  name: "",
  kcal: "",
  protein: "",
  carbs: "",
  fat: "",
  trackMode: "grams" as "grams" | "items",
  trackModeManual: false,
};

function ListTextAction({
  label,
  onPress,
  color,
}: {
  label: string;
  onPress: () => void;
  color: string;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <Text style={[styles.listAction, { color }]}>{label}</Text>
    </Pressable>
  );
}

function FoodListRow({
  food,
  isActive,
  onEdit,
  onDelete,
}: {
  food: Food;
  isActive: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const colors = useColors();

  return (
    <View
      style={[
        styles.foodRow,
        { borderBottomColor: colors.border },
        isActive && { backgroundColor: colors.ghostBg, borderRadius: 8 },
      ]}
    >
      <View style={styles.foodTopRow}>
        <Text style={[styles.foodName, { color: colors.text }]} numberOfLines={1}>
          {food.name}
        </Text>
        <Text
          style={[
            styles.measureBadge,
            { color: colors.muted, borderColor: colors.border, backgroundColor: colors.inputBg },
          ]}
        >
          {formatMeasureBadge(food)}
        </Text>
      </View>
      <View style={styles.foodBottomRow}>
        <MutedText style={styles.macroLine} numberOfLines={1}>
          {formatMacroLine(food)}
        </MutedText>
        <View style={styles.foodActions}>
          <ListTextAction label="Edit" onPress={onEdit} color={colors.accent} />
          <Text style={[styles.actionSep, { color: colors.border }]}>·</Text>
          <ListTextAction label="Delete" onPress={onDelete} color={colors.error} />
        </View>
      </View>
    </View>
  );
}

function MacroFoodSection({
  title,
  count,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const colors = useColors();

  return (
    <View style={[styles.macroSection, { borderColor: colors.border }]}>
      <Pressable
        onPress={onToggle}
        style={({ pressed }) => [
          styles.sectionHeader,
          { backgroundColor: colors.ghostBg },
          pressed && { opacity: 0.85 },
        ]}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <Text style={[styles.sectionChevron, { color: colors.muted }]}>{expanded ? "▾" : "▸"}</Text>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
        <View style={[styles.sectionCountPill, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <Text style={[styles.sectionCount, { color: colors.muted }]}>{count}</Text>
        </View>
      </Pressable>
      {expanded ? <View style={styles.sectionBody}>{children}</View> : null}
    </View>
  );
}

function FoodFormPanel({
  form,
  setForm,
  isEditing,
  saving,
  onSubmit,
  onCancel,
}: {
  form: typeof emptyForm;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyForm>>;
  isEditing: boolean;
  saving: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const colors = useColors();
  const itemServingHint =
    form.trackMode === "items" && form.name.trim()
      ? formatAutoServingHint({ name: form.name, trackMode: "items" })
      : null;
  const perItemPreview =
    form.trackMode === "items" && form.name.trim()
      ? formatMacrosPerItemLine({
          name: form.name,
          trackMode: "items",
          kcalPer100g: Number(form.kcal) || 0,
          proteinPer100g: Number(form.protein) || 0,
          carbsPer100g: Number(form.carbs) || 0,
          fatPer100g: Number(form.fat) || 0,
        })
      : null;

  return (
    <View style={[styles.formPanel, { borderColor: colors.border, backgroundColor: colors.ghostBg }]}>
      <View style={styles.formPanelHeader}>
        <Text style={[styles.formHeading, { color: colors.text }]}>
          {isEditing ? "Edit food" : "Add a new food"}
        </Text>
        <Pressable onPress={onCancel} hitSlop={8}>
          <Text style={[styles.cancelLink, { color: colors.muted }]}>
            {isEditing ? "Cancel" : "Close"}
          </Text>
        </Pressable>
      </View>

      <FormInput
        label="Name"
        value={form.name}
        onChangeText={(v) =>
          setForm((f) => {
            const inferred = inferTrackModeFromName(v);
            const next = { ...f, name: v };
            if (!f.trackModeManual) {
              next.trackMode = inferred.trackMode;
            }
            return next;
          })
        }
        placeholder="e.g. Chicken breast"
      />

      <Text style={[styles.fieldLabel, { color: colors.muted }]}>Macros per 100g</Text>
      <View style={styles.macroGrid}>
        <FormInput
          label="Cal"
          value={form.kcal}
          onChangeText={(v) => setForm((f) => ({ ...f, kcal: v }))}
          keyboardType="decimal-pad"
          containerStyle={styles.macroCellCal}
          style={styles.compactInput}
        />
        <FormInput
          label="Prot"
          value={form.protein}
          onChangeText={(v) => setForm((f) => ({ ...f, protein: v }))}
          keyboardType="decimal-pad"
          containerStyle={styles.macroCell}
          style={styles.compactInput}
        />
        <FormInput
          label="Carbs"
          value={form.carbs}
          onChangeText={(v) => setForm((f) => ({ ...f, carbs: v }))}
          keyboardType="decimal-pad"
          containerStyle={styles.macroCell}
          style={styles.compactInput}
        />
        <FormInput
          label="Fat"
          value={form.fat}
          onChangeText={(v) => setForm((f) => ({ ...f, fat: v }))}
          keyboardType="decimal-pad"
          containerStyle={styles.macroCell}
          style={styles.compactInput}
        />
      </View>

      <Text style={[styles.fieldLabel, { color: colors.muted }]}>How do you measure this food?</Text>
      <View style={[styles.picker, { borderColor: colors.border, backgroundColor: colors.inputBg }]}>
        <Picker
          selectedValue={form.trackMode}
          onValueChange={(v) => {
            setForm((f) => ({
              ...f,
              trackMode: v as "grams" | "items",
              trackModeManual: true,
            }));
          }}
          dropdownIconColor={colors.text}
          style={{ color: colors.text }}
        >
          <Picker.Item label="By grams (weigh on scales)" value="grams" />
          <Picker.Item label="By individual items (e.g. 1 bar)" value="items" />
        </Picker>
      </View>

      {form.trackMode === "items" ? (
        <View style={styles.itemAutoBlock}>
          {itemServingHint ? (
            <MutedText>{itemServingHint}</MutedText>
          ) : (
            <MutedText>Enter a food name to detect serving size.</MutedText>
          )}
          {perItemPreview ? (
            <MutedText>{perItemPreview}</MutedText>
          ) : form.name.trim() ? (
            <MutedText>Enter macros per 100g above — calories per item are calculated automatically.</MutedText>
          ) : null}
        </View>
      ) : null}

      <PrimaryButton
        title={isEditing ? "Save changes" : "Add to database"}
        onPress={onSubmit}
        loading={saving}
        style={styles.submitBtn}
      />
    </View>
  );
}

export function FoodDatabaseSection({ onSaved }: FoodDatabaseSectionProps) {
  const colors = useColors();
  const [foods, setFoods] = useState<Food[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedSections, setExpandedSections] =
    useState<Record<MacroCategory, boolean>>(DEFAULT_EXPANDED);
  const [addFormOpen, setAddFormOpen] = useState(false);
  const foodsByMacro = useMemo(() => groupFoodsByMacro(foods), [foods]);
  const isEditing = Number(form.editId) > 0;
  const showForm = isEditing || addFormOpen;
  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ ingredients: unknown[] }>("/ingredients.php");
      const items = Array.isArray(data.ingredients) ? data.ingredients : [];
      setFoods(
        items
          .map((row) => apiIngredientToCatalogItem(row))
          .filter((row): row is Food => row != null)
      );
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load foods.");
      setHintError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const closeForm = () => {
    setForm(emptyForm);
    setAddFormOpen(false);
    setHint("");
    setHintError(false);
  };

  const toggleSection = (key: MacroCategory) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const startEdit = (food: Food) => {
    const category = dominantMacroCategory(food);
    setExpandedSections((prev) => ({ ...prev, [category]: true }));
    setAddFormOpen(false);
    setForm({
      editId: String(food.id),
      name: food.name || "",
      kcal: String(food.kcalPer100g ?? ""),
      protein: String(food.proteinPer100g ?? ""),
      carbs: String(food.carbsPer100g ?? ""),
      fat: String(food.fatPer100g ?? ""),
      trackMode: food.trackMode === "items" ? "items" : "grams",
      trackModeManual: true,
    });
    setHint("");
    setHintError(false);
  };

  const readPayload = () => {
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      kcalPer100g: Number(form.kcal),
      proteinPer100g: Number(form.protein),
      carbsPer100g: Number(form.carbs),
      fatPer100g: Number(form.fat),
      trackMode: form.trackMode,
      gramsPerItem: null,
      itemLabel: null,
    };
    if (form.trackMode === "items") {
      const serving = resolveItemServingForSave({
        name: form.name.trim(),
        trackMode: "items",
      });
      payload.gramsPerItem = serving.gramsPerItem;
      payload.itemLabel = serving.itemLabel;
    }
    const editId = Number(form.editId);
    if (Number.isFinite(editId) && editId > 0) payload.id = editId;
    return payload;
  };

  const submit = async () => {
    setSaving(true);
    setHint("");
    try {
      const payload = readPayload();
      const editing = Number.isFinite(payload.id as number) && (payload.id as number) > 0;
      await apiFetch("/ingredients.php", {
        method: editing ? "PUT" : "POST",
        body: payload,
      });
      const savedCategory = dominantMacroCategory({
        id: 0,
        name: form.name,
        kcalPer100g: Number(form.kcal),
        proteinPer100g: Number(form.protein),
        carbsPer100g: Number(form.carbs),
        fatPer100g: Number(form.fat),
      });
      setExpandedSections((prev) => ({ ...prev, [savedCategory]: true }));
      closeForm();
      await load();
      onSaved(editing ? "Food updated." : "Food added.");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save food.");
      setHintError(true);
    } finally {
      setSaving(false);
    }
  };

  const deleteFood = (food: Food) => {
    confirmAction(
      "Delete food?",
      `Are you sure you want to delete ${food.name} from the food database?`,
      async () => {
        try {
          await apiFetch(`/ingredients.php?id=${food.id}`, {
            method: "DELETE",
            body: { id: food.id },
          });
          if (Number(form.editId) === food.id) closeForm();
          await load();
          onSaved("The food has been removed from your database.", "Deleted");
        } catch (err) {
          setHint(err instanceof Error ? err.message : "Could not delete food.");
          setHintError(true);
        }
      }
    );
  };

  const formPanel = showForm ? (
    <FoodFormPanel
      form={form}
      setForm={setForm}
      isEditing={isEditing}
      saving={saving}
      onSubmit={submit}
      onCancel={closeForm}
    />
  ) : null;

  return (
    <Card>
      <SettingsSectionHeader
        title="Food database"
        actions={
          !showForm ? (
            <Pressable
              onPress={() => setAddFormOpen(true)}
              style={({ pressed }) => [
                styles.addFoodBtn,
                { backgroundColor: colors.buttonBg, opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <Text style={[styles.addFoodBtnText, { color: colors.buttonText }]}>+ Add</Text>
            </Pressable>
          ) : null
        }
      />
      <MutedText style={styles.intro}>
        Search your foods and Open Food Facts below, or add manually with + Add.
      </MutedText>

      <UkFoodRegisterPanel
        onEditFood={(id) => {
          const food = foods.find((f) => f.id === id);
          if (food) startEdit(food);
        }}
        onImported={async () => {
          await load();
          onSaved("Food added to your database.");
        }}
      />

      {isEditing ? formPanel : null}

      {foods.length === 0 ? (
        <MutedText style={styles.empty}>No foods yet. Tap + Add food to create your first entry.</MutedText>
      ) : (
        <View style={[styles.libraryPanel, { borderColor: colors.border }]}>
          <View style={styles.libraryHeader}>
            <Text style={[styles.libraryTitle, { color: colors.text }]}>Your foods</Text>
            <View style={[styles.foodCountPill, { backgroundColor: colors.ghostBg, borderColor: colors.border }]}>
              <Text style={[styles.foodCountText, { color: colors.muted }]}>{foods.length}</Text>
            </View>
          </View>

          <View style={styles.macroSections}>
            {MACRO_SECTIONS.map((section) => {
              const sectionFoods = foodsByMacro[section.key];
              if (sectionFoods.length === 0) return null;

              return (
                <MacroFoodSection
                  key={section.key}
                  title={section.title}
                  count={sectionFoods.length}
                  expanded={expandedSections[section.key]}
                  onToggle={() => toggleSection(section.key)}
                >
                  {sectionFoods.map((food) => (
                    <FoodListRow
                      key={food.id}
                      food={food}
                      isActive={Number(form.editId) === food.id}
                      onEdit={() => startEdit(food)}
                      onDelete={() => deleteFood(food)}
                    />
                  ))}
                </MacroFoodSection>
              );
            })}
          </View>
        </View>
      )}

      {!isEditing && addFormOpen ? formPanel : null}

      {!showForm && foods.length > 0 ? (
        <Pressable
          onPress={() => setAddFormOpen(true)}
          style={({ pressed }) => [
            styles.addFoodFooter,
            { borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={[styles.addFoodFooterText, { color: colors.accent }]}>+ Add another food</Text>
        </Pressable>
      ) : null}

      {hint ? (
        <MutedText error={hintError} style={styles.hint}>
          {hint}
        </MutedText>
      ) : null}

    </Card>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 4, fontSize: 13, lineHeight: 18 },
  libraryPanel: {
    marginTop: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  libraryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 4,
  },
  libraryTitle: { fontSize: 14, fontWeight: "700" },
  foodCountPill: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 40,
    alignItems: "center",
  },
  foodCountText: { fontSize: 12, fontWeight: "700" },
  macroSections: { gap: 6 },
  macroSection: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    overflow: "hidden",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  sectionChevron: { fontSize: 11, width: 12 },
  sectionTitle: { fontSize: 14, fontWeight: "700", flex: 1 },
  sectionCountPill: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    minWidth: 26,
    alignItems: "center",
  },
  sectionCount: { fontSize: 12, fontWeight: "700" },
  sectionBody: { paddingHorizontal: 8, paddingBottom: 4 },
  foodRow: {
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  foodTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  foodName: { fontSize: 14, fontWeight: "600", flex: 1 },
  measureBadge: {
    fontSize: 10,
    fontWeight: "600",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  foodBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  macroLine: { fontSize: 12, lineHeight: 16, flex: 1 },
  foodActions: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 },
  listAction: { fontSize: 12, fontWeight: "600" },
  actionSep: { fontSize: 12 },
  formPanel: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  formPanelHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  formHeading: { fontSize: 15, fontWeight: "700", flex: 1 },
  macroGrid: { flexDirection: "row", flexWrap: "nowrap", gap: 6 },
  macroCellCal: { flex: 1.15, minWidth: 0 },
  macroCell: { flex: 1, minWidth: 0 },
  compactInput: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 8,
    fontSize: 15,
    borderRadius: 10,
  },
  fieldLabel: { fontSize: 12, fontWeight: "600", marginTop: 2 },
  picker: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, overflow: "hidden" },
  itemAutoBlock: { gap: 6, marginTop: 2 },
  submitBtn: { alignSelf: "stretch", minHeight: 44, marginTop: 4 },
  cancelLink: { fontSize: 13, fontWeight: "600" },
  addFoodBtn: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addFoodBtnText: { fontSize: 13, fontWeight: "700" },
  addFoodFooter: {
    marginTop: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    borderStyle: "dashed",
    paddingVertical: 12,
    alignItems: "center",
  },
  addFoodFooterText: { fontSize: 14, fontWeight: "600" },
  empty: { marginTop: 12, fontSize: 13 },
  hint: { marginTop: 10, fontSize: 13 },
});

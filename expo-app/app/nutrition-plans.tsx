import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import type { MacroColorKey } from "../src/lib/macroColors";
import { apiFetch } from "../src/api/client";
import { apiIngredientToCatalogItem, enrichCatalogItem } from "../src/lib/foodSearch";
import { InlineIngredientField } from "../src/components/InlineIngredientField";
import { confirmAction } from "../src/lib/confirm";
import {
  defaultWeightGramsForNewRow,
  formatQuantity,
  formatQuantityDisplay,
  gramsFromQuantity,
  isItemMode,
  normalizeIngredient,
  quantityFromRow,
  type MealRow,
} from "../src/lib/ingredientServings";
import {
  dailyTotalsFromMeals,
  formatCaloriesDisplay,
  formatGramMacroDisplay,
  ingredientById,
  mealOptionView,
  roundMacrosForDisplay,
  rowMacros,
  slotTotals,
  type IngredientCatalogItem,
  type Meal,
} from "../src/lib/mealMacros";
import {
  hasAlternative,
  resolveActiveOption,
  sanitizeMealForSave,
  type MealOptionKey,
} from "../src/lib/mealVariants";
import {
  applyMealTemplate,
  normalizeMealTemplates,
  type MealTemplate,
} from "../src/lib/mealTemplates";
import { MealOptionPicker } from "../src/components/MealOptionPicker";
import { MealTemplatePickerModal } from "../src/components/MealTemplatePickerModal";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MacroSummaryGrid, type MacroSummaryItem } from "../src/components/MacroSummaryGrid";
import { GhostButton } from "../src/components/GhostButton";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { formatPlanChangesWeekUk } from "../src/lib/planChangesWeek";
import {
  MEAL_PLAN_DAY_CONFIG,
  mealPlanDayFromParam,
  type MealPlanDay,
} from "../src/lib/mealPlanDay";
import { MealPlanDayToggle } from "../src/components/MealPlanDayToggle";
import { MAX_MEALS, MIN_MEALS, normalizeMealsFromApi } from "../src/lib/normalizeMeals";
import { defaultMealsFromCatalog } from "../src/lib/mealPlanDay";
import { useColors } from "../src/theme/ThemeContext";
import { useAuth } from "../src/theme/AuthContext";
import {
  canManageNutritionPlans,
  coachedNutritionPlanMessage,
} from "../src/lib/coachingAccess";
import { CoachManagedPlansBanner } from "../src/components/CoachManagedPlansBanner";

const DAILY_MACRO_SUMMARY: {
  key: MacroColorKey;
  shortLabel: string;
  label: string;
  format: (t: ReturnType<typeof roundMacrosForDisplay>) => string;
}[] = [
  { key: "calories", shortLabel: "Cal", label: "Calories", format: (t) => `${formatCaloriesDisplay(t.calories)} kcal` },
  { key: "carbs", shortLabel: "Carbs", label: "Carbs (g)", format: (t) => formatGramMacroDisplay(t.carbs) },
  { key: "protein", shortLabel: "Protein", label: "Protein (g)", format: (t) => formatGramMacroDisplay(t.protein) },
  { key: "fat", shortLabel: "Fat", label: "Fat (g)", format: (t) => formatGramMacroDisplay(t.fat) },
];

const MEAL_MACRO_PILLS: {
  key: MacroColorKey;
  shortLabel: string;
  label: string;
  format: (t: ReturnType<typeof roundMacrosForDisplay>) => string;
}[] = [
  { key: "calories", shortLabel: "Cal", label: "Calories", format: (t) => formatCaloriesDisplay(t.calories) },
  { key: "carbs", shortLabel: "Carbs", label: "Carbs", format: (t) => formatGramMacroDisplay(t.carbs) },
  { key: "protein", shortLabel: "Protein", label: "Protein", format: (t) => formatGramMacroDisplay(t.protein) },
  { key: "fat", shortLabel: "Fat", label: "Fat", format: (t) => formatGramMacroDisplay(t.fat) },
];

function macroSummaryItems(
  defs: typeof DAILY_MACRO_SUMMARY,
  totals: ReturnType<typeof roundMacrosForDisplay>
): MacroSummaryItem[] {
  return defs.map(({ key, label, shortLabel, format }) => ({
    key,
    label,
    shortLabel,
    value: format(totals),
  }));
}

/** Flex weights for ingredient table columns (share of row width). */
const COL_FLEX = {
  name: 2.35,
  amount: 1.05,
  macro: 0.72,
  remove: 0.5,
} as const;

export default function NutritionPlansScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const plansEditable = canManageNutritionPlans(user);
  const params = useLocalSearchParams<{ plan?: string }>();
  const initialPlanDay = mealPlanDayFromParam(params.plan) ?? "training";
  const [planDay, setPlanDay] = useState<MealPlanDay>(initialPlanDay);
  const planConfig = MEAL_PLAN_DAY_CONFIG[planDay];
  const { width: screenWidth } = useWindowDimensions();
  const compact = screenWidth < 400;
  const tableFontSize = compact ? 12 : 14;
  const tableHeadFontSize = compact ? 11 : 12;
  const [meals, setMeals] = useState<Meal[]>(
    defaultMealsFromCatalog([]).map((m) => ({ ...m, rows: [...m.rows] }))
  );
  const [catalog, setCatalog] = useState<IngredientCatalogItem[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [addingIngredientMealIndex, setAddingIngredientMealIndex] = useState<number | null>(
    null
  );
  const [replacingIngredient, setReplacingIngredient] = useState<{
    mealIndex: number;
    rowIndex: number;
  } | null>(null);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [templates, setTemplates] = useState<MealTemplate[]>([]);
  const [templatePickerMealIndex, setTemplatePickerMealIndex] = useState<number | null>(null);

  const totals = useMemo(() => dailyTotalsFromMeals(meals, catalog), [meals, catalog]);
  const totalsDisplay = useMemo(() => roundMacrosForDisplay(totals), [totals]);
  const dailyMacroItems = useMemo(
    () => macroSummaryItems(DAILY_MACRO_SUMMARY, totalsDisplay),
    [totalsDisplay]
  );

  const loadCatalog = useCallback(async () => {
    const data = await apiFetch<{ ingredients: IngredientCatalogItem[] }>("/ingredients.php");
    const items = Array.isArray(data.ingredients) ? data.ingredients : [];
    const normalized = items.map((ing) => apiIngredientToCatalogItem(ing)).filter(
      (ing): ing is IngredientCatalogItem => ing != null
    );
    if (normalized.length === 0) {
      throw new Error("Ingredient database is empty. Run npm run db:setup in server/.");
    }
    return normalized;
  }, []);

  const loadMeals = useCallback(
    async (cat: IngredientCatalogItem[], day: MealPlanDay) => {
      const { apiPath, defaultMeals } = MEAL_PLAN_DAY_CONFIG[day];
      const data = await apiFetch<{ meals: unknown }>(apiPath);
      return normalizeMealsFromApi(data.meals, cat, defaultMeals);
    },
    []
  );

  const loadTemplates = useCallback(async () => {
    const data = await apiFetch<{ templates: unknown }>("/meal-templates.php");
    return normalizeMealTemplates(data.templates);
  }, []);

  const init = useCallback(async () => {
    setLoading(true);
    try {
      const cat = await loadCatalog();
      setCatalog(cat);
      const [loaded, loadedTemplates] = await Promise.all([
        loadMeals(cat, planDay),
        loadTemplates(),
      ]);
      setMeals(loaded);
      setTemplates(loadedTemplates);
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load ingredient database.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, [loadCatalog, loadMeals, loadTemplates, planDay]);

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    const fromUrl = mealPlanDayFromParam(params.plan);
    if (fromUrl && fromUrl !== planDay) {
      setPlanDay(fromUrl);
    }
  }, [params.plan, planDay]);

  const handlePlanDayChange = useCallback(
    (next: MealPlanDay) => {
      if (next === planDay) return;
      const apply = () => {
        setPlanDay(next);
        setEditingIndex(null);
        setAddingIngredientMealIndex(null);
        setReplacingIngredient(null);
        setTemplatePickerMealIndex(null);
        setHint("");
        setHintError(false);
      };
      if (editingIndex !== null) {
        confirmAction(
          "Switch day type?",
          "You have unsaved edits on this meal. Discard them and load the other plan?",
          apply,
          { confirmLabel: "Switch" }
        );
        return;
      }
      apply();
    },
    [editingIndex, planDay]
  );

  const persistMeals = useCallback(
    async (nextMeals: Meal[], successMessage?: string) => {
      if (!canManageNutritionPlans(user)) {
        setHint(coachedNutritionPlanMessage(user));
        setHintError(true);
        return;
      }
      const payload = nextMeals.map(sanitizeMealForSave);
      const { apiPath, syncRoadmap } = MEAL_PLAN_DAY_CONFIG[planDay];
      setSaving(true);
      try {
        await apiFetch(apiPath, {
          method: "POST",
          body: { meals: payload },
        });
        setMeals(nextMeals);
        try {
          setTemplates(await loadTemplates());
        } catch {
          /* templates refresh is best-effort */
        }
        let roadmapNote = "";
        try {
          const sync = await syncRoadmap(payload, catalog);
          if (sync.ok && sync.weekStart) {
            roadmapNote = ` Roadmap week from ${formatPlanChangesWeekUk(sync.weekStart)}.`;
          } else if (sync.ok) {
            roadmapNote = " Coaching roadmap updated.";
          }
        } catch (syncErr) {
          console.warn("Client roadmap sync after meal save failed:", syncErr);
          roadmapNote = " (Roadmap sync skipped — meals are saved.)";
        }
        if (successMessage) {
          setHint(`${successMessage}${roadmapNote}`);
          setHintError(false);
        }
      } catch (err) {
        setHint(err instanceof Error ? err.message : "Could not save meals.");
        setHintError(true);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [catalog, loadTemplates, planDay, user]
  );

  const applyTemplate = (mealIndex: number, template: MealTemplate) => {
    setMeals((prev) => {
      const next = [...prev];
      next[mealIndex] = applyMealTemplate(next[mealIndex], template);
      return next;
    });
    setTemplatePickerMealIndex(null);
    setReplacingIngredient(null);
    setAddingIngredientMealIndex(null);
    setHint(`"${template.name}" applied. Tap Save when ready.`);
    setHintError(false);
  };

  const saveMeal = async (index: number) => {
    try {
      await persistMeals(meals, `${meals[index].name} saved.`);
      setEditingIndex(null);
      setAddingIngredientMealIndex(null);
      setReplacingIngredient(null);
    } catch {
      /* hint set in persistMeals */
    }
  };

  const addMeal = async () => {
    if (meals.length >= MAX_MEALS) {
      setHint(`You can add up to ${MAX_MEALS} meals.`);
      setHintError(true);
      return;
    }
    const next = [...meals, { name: `Meal ${meals.length + 1}`, rows: [] }];
    try {
      await persistMeals(next, `${next[next.length - 1].name} added.`);
      setEditingIndex(next.length - 1);
      setAddingIngredientMealIndex(null);
      setReplacingIngredient(null);
    } catch {
      /* hint set in persistMeals */
    }
  };

  const deleteMeal = (index: number) => {
    if (meals.length <= MIN_MEALS) {
      setHint("At least one meal is required.");
      setHintError(true);
      return;
    }
    const name = meals[index]?.name ?? "This meal";
    confirmAction(
      "Delete meal?",
      `Remove "${name}" and all of its ingredients?`,
      async () => {
        const next = meals.filter((_, i) => i !== index);
        try {
          await persistMeals(next, "Meal deleted.");
          setEditingIndex(null);
          setAddingIngredientMealIndex(null);
          setReplacingIngredient(null);
        } catch {
          /* hint set in persistMeals */
        }
      },
      { confirmLabel: "Delete" }
    );
  };

  const cancelEdit = async () => {
    setEditingIndex(null);
    setAddingIngredientMealIndex(null);
    setReplacingIngredient(null);
    try {
      const loaded = await loadMeals(catalog, planDay);
      setMeals(loaded);
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not reload meal.");
      setHintError(true);
    }
  };

  const updateActiveOptionName = (index: number, name: string) => {
    setMeals((prev) => {
      const next = [...prev];
      const meal = next[index];
      if (resolveActiveOption(meal) === "alternative" && meal.alternative) {
        next[index] = {
          ...meal,
          alternative: {
            ...meal.alternative,
            name,
          },
        };
      } else {
        next[index] = { ...meal, name };
      }
      return next;
    });
  };

  const selectMealOption = async (mealIndex: number, option: MealOptionKey) => {
    const meal = meals[mealIndex];
    if (option === "alternative" && !meal?.alternative) return;

    const next = meals.map((m, i) =>
      i === mealIndex ? { ...m, activeOption: option } : m
    );
    setMeals(next);
    setReplacingIngredient(null);
    setAddingIngredientMealIndex(null);

    if (editingIndex !== mealIndex) {
      try {
        await persistMeals(next);
      } catch {
        /* hint set in persistMeals */
      }
    }
  };

  const addAlternativeMeal = (mealIndex: number) => {
    setMeals((prev) => {
      const next = [...prev];
      const meal = next[mealIndex];
      next[mealIndex] = {
        ...meal,
        alternative: {
          name: `Alt ${meal.name}`,
          rows: [],
        },
        activeOption: "alternative",
      };
      return next;
    });
    setReplacingIngredient(null);
    setAddingIngredientMealIndex(null);
  };

  const mutateActiveRows = (
    mealIndex: number,
    updater: (rows: MealRow[]) => MealRow[]
  ) => {
    setMeals((prev) => {
      const next = [...prev];
      const meal = next[mealIndex];
      const opt = resolveActiveOption(meal);
      if (opt === "alternative" && meal.alternative) {
        next[mealIndex] = {
          ...meal,
          alternative: {
            ...meal.alternative,
            rows: updater(meal.alternative.rows),
          },
        };
      } else {
        next[mealIndex] = { ...meal, rows: updater(meal.rows) };
      }
      return next;
    });
  };

  const startAddingIngredient = (mealIndex: number) => {
    setAddingIngredientMealIndex(mealIndex);
  };

  const appendIngredient = (mealIndex: number, ingredient: IngredientCatalogItem) => {
    mergeCatalogItem(ingredient);
    mutateActiveRows(mealIndex, (rows) => [
      ...rows,
      {
        ingredientId: Number(ingredient.id),
        weightGrams: defaultWeightGramsForNewRow(ingredient),
      },
    ]);
    setAddingIngredientMealIndex(null);
  };

  const replaceIngredient = (
    mealIndex: number,
    rowIndex: number,
    ingredient: IngredientCatalogItem
  ) => {
    mergeCatalogItem(ingredient);
    mutateActiveRows(mealIndex, (rows) => {
      const nextRows = [...rows];
      const prevRow = nextRows[rowIndex];
      nextRows[rowIndex] = {
        ingredientId: Number(ingredient.id),
        weightGrams:
          prevRow?.weightGrams > 0
            ? prevRow.weightGrams
            : defaultWeightGramsForNewRow(ingredient),
      };
      return nextRows;
    });
    setReplacingIngredient(null);
  };

  const mergeCatalogItem = (ingredient: IngredientCatalogItem) => {
    const enriched = enrichCatalogItem({
      ...ingredient,
      name: String(ingredient.name ?? "").trim() || "Unknown food",
    });
    setCatalog((prev) => {
      const id = Number(enriched.id);
      if (prev.some((item) => Number(item.id) === id)) {
        return prev.map((item) => (Number(item.id) === id ? enriched : item));
      }
      return [...prev, enriched].sort((a, b) =>
        (a.name ?? "").localeCompare(b.name ?? "", undefined, { sensitivity: "base" })
      );
    });
  };

  const removeRow = (mealIndex: number, rowIndex: number) => {
    mutateActiveRows(mealIndex, (rows) => {
      const nextRows = [...rows];
      nextRows.splice(rowIndex, 1);
      return nextRows;
    });
  };

  const updateRow = (
    mealIndex: number,
    rowIndex: number,
    patch: Partial<MealRow>
  ) => {
    mutateActiveRows(mealIndex, (rows) => {
      const nextRows = [...rows];
      nextRows[rowIndex] = { ...nextRows[rowIndex], ...patch };
      return nextRows;
    });
  };

  return (
    <Screen scroll={false} contentStyle={styles.screenBody}>
      <AppHeader
        title="Nutrition Plans"
        subtitle={planDay === "training" ? "Training day meals" : "Rest day meals"}
        back
      />
      <CoachManagedPlansBanner user={user} />

      <Card style={styles.pinnedTotalsCard}>
        <SectionTitle style={styles.pinnedTitle}>{planConfig.dailyTitle}</SectionTitle>
        <MealPlanDayToggle
          compact
          value={planDay}
          onChange={handlePlanDayChange}
          leadText="Choose which day type you are eating."
        />
        <MacroSummaryGrid items={dailyMacroItems} variant="daily" compact />
      </Card>

      <ScrollView
        style={styles.mealScroll}
        contentContainerStyle={styles.mealScrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {hint ? <MutedText error={hintError}>{hint}</MutedText> : null}

        {loading ? (
          <Card>
            <ActivityIndicator color={colors.accent} />
            <MutedText style={{ marginTop: 10, textAlign: "center" }}>Loading meal plan…</MutedText>
          </Card>
        ) : null}

        {!loading &&
          meals.map((meal, mealIndex) => {
          const isEditing = editingIndex === mealIndex;
          const isAddingIngredient = addingIngredientMealIndex === mealIndex;
          const activeView = mealOptionView(meal);
          const activeRows = activeView.rows;
          const t = roundMacrosForDisplay(slotTotals(meal, catalog));
          return (
            <Card key={mealIndex}>
              <View style={styles.mealHeader}>
                <MealOptionPicker
                  meal={meal}
                  onSelectOption={(option) => void selectMealOption(mealIndex, option)}
                />
                {!isEditing && plansEditable ? (
                  <Pressable
                    onPress={() => {
                      setAddingIngredientMealIndex(null);
                      setReplacingIngredient(null);
                      setEditingIndex(mealIndex);
                    }}
                    style={({ pressed }) => [
                      styles.editMealBtn,
                      {
                        borderColor: colors.accent,
                        backgroundColor: pressed ? colors.pillBg : colors.ghostBg,
                      },
                    ]}
                  >
                    <Text style={[styles.editMealBtnText, { color: colors.accent }]}>Edit meal</Text>
                  </Pressable>
                ) : null}
              </View>

              {isEditing ? (
                <View style={styles.mealEditActions}>
                  {!hasAlternative(meal) ? (
                    <Pressable
                      onPress={() => addAlternativeMeal(mealIndex)}
                      accessibilityRole="button"
                      accessibilityLabel="Add alternative meal"
                      style={({ pressed }) => [
                        styles.mealEditAction,
                        { opacity: pressed ? 0.7 : 1 },
                      ]}
                    >
                      <Text style={[styles.mealEditActionText, { color: colors.accent }]}>
                        + Alternative
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => setTemplatePickerMealIndex(mealIndex)}
                    accessibilityRole="button"
                    accessibilityLabel="Select meal from templates"
                    style={({ pressed }) => [
                      styles.mealEditAction,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.mealEditActionText, { color: colors.accent }]}>
                      Select from templates
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {isEditing && (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.text }]}>
                    {resolveActiveOption(meal) === "alternative"
                      ? "Alternative meal name"
                      : "Primary meal name"}
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        color: colors.text,
                        backgroundColor: colors.inputBg,
                        borderColor: colors.border,
                      },
                    ]}
                    value={activeView.name}
                    onChangeText={(text) => updateActiveOptionName(mealIndex, text)}
                    autoCorrect={false}
                    autoCapitalize="words"
                  />
                </View>
              )}

              <MacroSummaryGrid
                items={macroSummaryItems(MEAL_MACRO_PILLS, t)}
                variant="meal"
              />

              {activeRows.length === 0 && !isEditing ? (
                <MutedText>No ingredients yet.</MutedText>
              ) : (
                <>
                  <View style={styles.table}>
                    <View style={[styles.tableRow, styles.tableHead]}>
                      <Text
                        style={[
                          styles.colName,
                          styles.tableHeadCell,
                          { color: colors.muted, fontSize: tableHeadFontSize },
                        ]}
                      >
                        {compact ? "Food" : "Ingredient"}
                      </Text>
                      <Text
                        style={[
                          styles.colAmount,
                          styles.tableHeadCell,
                          styles.tableHeadCenter,
                          { color: colors.muted, fontSize: tableHeadFontSize },
                        ]}
                      >
                        {compact ? "Amt" : "Amount"}
                      </Text>
                      {(["Cal", "P", "C", "F"] as const).map((h) => (
                        <Text
                          key={h}
                          style={[
                            styles.colMacro,
                            styles.tableHeadCell,
                            styles.tableHeadCenter,
                            { color: colors.muted, fontSize: tableHeadFontSize },
                          ]}
                        >
                          {h}
                        </Text>
                      ))}
                      {isEditing ? (
                        <View style={styles.colRemove} />
                      ) : null}
                    </View>
                    {activeRows.map((row, rowIndex) => {
                      const ing = ingredientById(catalog, row.ingredientId);
                      const rm = rowMacros(row, catalog);
                      return (
                        <View
                          key={rowIndex}
                          style={[styles.tableRow, { borderColor: colors.border }]}
                        >
                          <View style={styles.colName}>
                            {isEditing ? (
                              <InlineIngredientField
                                ingredientName={ing?.name ?? "Unknown"}
                                active={
                                  replacingIngredient?.mealIndex === mealIndex &&
                                  replacingIngredient?.rowIndex === rowIndex
                                }
                                onActivate={() =>
                                  setReplacingIngredient({ mealIndex, rowIndex })
                                }
                                onSelect={(item) =>
                                  replaceIngredient(mealIndex, rowIndex, item)
                                }
                                onClose={() => setReplacingIngredient(null)}
                                fontSize={tableFontSize}
                              />
                            ) : (
                              <Text
                                style={[
                                  styles.tableCell,
                                  {
                                    color: colors.text,
                                    fontSize: tableFontSize,
                                    fontWeight: "500",
                                  },
                                ]}
                                numberOfLines={2}
                              >
                                {ing?.name ?? "Unknown"}
                              </Text>
                            )}
                          </View>
                          {isEditing ? (
                            <View style={[styles.colAmount, styles.qtyCell]}>
                              <TextInput
                                style={[
                                  styles.qtyInput,
                                  {
                                    color: colors.text,
                                    backgroundColor: colors.inputBg,
                                    borderColor: colors.border,
                                    fontSize: tableFontSize,
                                  },
                                ]}
                                keyboardType="decimal-pad"
                                value={formatQuantity(quantityFromRow(row, ing))}
                                onChangeText={(text) => {
                                  updateRow(mealIndex, rowIndex, {
                                    weightGrams: gramsFromQuantity(text, ing),
                                  });
                                }}
                              />
                              <Text style={{ color: colors.muted, fontSize: tableHeadFontSize }}>
                                {isItemMode(ing)
                                  ? normalizeIngredient(ing).itemLabel
                                  : "g"}
                              </Text>
                            </View>
                          ) : (
                            <Text
                              style={[
                                styles.colAmount,
                                styles.tableCell,
                                styles.tableCellCenter,
                                { color: colors.text, fontSize: tableFontSize },
                              ]}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.8}
                            >
                              {formatQuantityDisplay(row, ing)}
                            </Text>
                          )}
                          <Text
                            style={[
                              styles.colMacro,
                              styles.tableCell,
                              styles.tableCellCenter,
                              { color: colors.text, fontSize: tableFontSize },
                            ]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.8}
                          >
                            {Math.round(rm.calories)}
                          </Text>
                          <Text
                            style={[
                              styles.colMacro,
                              styles.tableCell,
                              styles.tableCellCenter,
                              { color: colors.text, fontSize: tableFontSize },
                            ]}
                            numberOfLines={1}
                          >
                            {formatGramMacroDisplay(rm.protein)}
                          </Text>
                          <Text
                            style={[
                              styles.colMacro,
                              styles.tableCell,
                              styles.tableCellCenter,
                              { color: colors.text, fontSize: tableFontSize },
                            ]}
                            numberOfLines={1}
                          >
                            {formatGramMacroDisplay(rm.carbs)}
                          </Text>
                          <Text
                            style={[
                              styles.colMacro,
                              styles.tableCell,
                              styles.tableCellCenter,
                              { color: colors.text, fontSize: tableFontSize },
                            ]}
                            numberOfLines={1}
                          >
                            {formatGramMacroDisplay(rm.fat)}
                          </Text>
                          {isEditing ? (
                            <Pressable
                              style={styles.colRemove}
                              onPress={() => removeRow(mealIndex, rowIndex)}
                              hitSlop={6}
                            >
                              <Text
                                style={{
                                  color: colors.error,
                                  fontSize: tableFontSize,
                                  fontWeight: "700",
                                  textAlign: "center",
                                }}
                              >
                                ×
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>

                  {isEditing && (
                    <View style={styles.addSection}>
                      {isAddingIngredient ? (
                        <>
                          <InlineIngredientField
                            ingredientName=""
                            active
                            onActivate={() => {}}
                            onSelect={(ingredient) => appendIngredient(mealIndex, ingredient)}
                            onClose={() => setAddingIngredientMealIndex(null)}
                            fontSize={tableFontSize}
                          />
                          <GhostButton
                            title="Cancel"
                            onPress={() => setAddingIngredientMealIndex(null)}
                          />
                        </>
                      ) : (
                        <GhostButton
                          title="Add ingredient"
                          onPress={() => {
                            setReplacingIngredient(null);
                            startAddingIngredient(mealIndex);
                          }}
                        />
                      )}
                    </View>
                  )}
                </>
              )}

              {isEditing ? (
                <View style={[styles.mealFooterWrap, { borderTopColor: colors.border }]}>
                  <View style={styles.mealFooter}>
                    <PrimaryButton
                      title="Save meal"
                      onPress={() => saveMeal(mealIndex)}
                      loading={saving}
                      style={styles.footerBtn}
                    />
                    <GhostButton title="Cancel" onPress={cancelEdit} style={styles.footerBtn} />
                  </View>
                  <Pressable
                    onPress={() => deleteMeal(mealIndex)}
                    disabled={saving || meals.length <= MIN_MEALS}
                    style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
                  >
                    <Text
                      style={[
                        styles.deleteMealText,
                        {
                          color: colors.error,
                          opacity: meals.length <= MIN_MEALS ? 0.45 : 1,
                        },
                      ]}
                    >
                      Delete meal
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </Card>
          );
        })}

        {!loading && plansEditable ? (
          <PrimaryButton
            title="Add meal"
            onPress={() => void addMeal()}
            loading={saving}
            disabled={meals.length >= MAX_MEALS}
            style={{ marginTop: 4, marginBottom: 8 }}
          />
        ) : null}
      </ScrollView>

      <MealTemplatePickerModal
        visible={templatePickerMealIndex !== null}
        templates={templates}
        mealSlotLabel={
          templatePickerMealIndex != null ? meals[templatePickerMealIndex]?.name : undefined
        }
        onSelect={(template) => {
          if (templatePickerMealIndex != null) {
            applyTemplate(templatePickerMealIndex, template);
          }
        }}
        onClose={() => setTemplatePickerMealIndex(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenBody: {
    flex: 1,
    gap: 10,
    paddingBottom: 0,
  },
  pinnedTotalsCard: {
    paddingVertical: 12,
    gap: 8,
    marginBottom: 0,
  },
  pinnedTitle: {
    marginBottom: 0,
  },
  mealScroll: {
    flex: 1,
  },
  mealScrollContent: {
    gap: 14,
    paddingBottom: 20,
  },
  mealHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 8,
  },
  editMealBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  editMealBtnText: { fontSize: 14, fontWeight: "700" },
  mealEditActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 10,
  },
  mealEditAction: {
    paddingVertical: 2,
  },
  mealEditActionText: {
    fontSize: 13,
    fontWeight: "600",
  },
  mealFooterWrap: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  mealFooter: {
    flexDirection: "row",
    gap: 8,
  },
  footerBtn: { flex: 1, minHeight: 44 },
  deleteMealText: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  field: { gap: 8, marginBottom: 8 },
  label: { fontSize: 14, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  table: { width: "100%" },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    width: "100%",
  },
  tableHead: { marginBottom: 2 },
  tableHeadCell: {
    fontWeight: "700",
    textTransform: "uppercase",
  },
  tableHeadCenter: { textAlign: "center" },
  tableCell: {},
  tableCellCenter: { textAlign: "center" },
  colName: { flex: COL_FLEX.name, minWidth: 0 },
  colAmount: { flex: COL_FLEX.amount, minWidth: 0 },
  colMacro: { flex: COL_FLEX.macro, minWidth: 0 },
  colRemove: {
    flex: COL_FLEX.remove,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyCell: { gap: 2, alignItems: "stretch" },
  qtyInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
    width: "100%",
    minWidth: 0,
  },
  addSection: { marginTop: 12, gap: 8 },
});

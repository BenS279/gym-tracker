import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import { CalorieProgressSummary } from "../src/components/CalorieProgressSummary";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { CheckInDateField } from "../src/components/CheckInDateField";
import { GhostButton } from "../src/components/GhostButton";
import { InlineIngredientField } from "../src/components/InlineIngredientField";
import { MacroSummaryGrid, type MacroSummaryItem } from "../src/components/MacroSummaryGrid";
import { MealPlanDayToggle } from "../src/components/MealPlanDayToggle";
import { MutedText } from "../src/components/MutedText";
import { Screen } from "../src/components/Screen";
import { MealPlanPickerModal } from "../src/components/MealPlanPickerModal";
import { confirmAction } from "../src/lib/confirm";
import {
  defaultLogMeals,
  loadPlanMealsForTarget,
  MAX_LOG_MEALS,
  mealPlanPickerOptions,
  normalizeDailyLogFromApi,
  planMealHasFoods,
  sanitizeMealForLogSave,
  targetPlanFromCheckIn,
  type MealPlanPickerOption,
} from "../src/lib/dailyNutritionLog";
import * as DevDate from "../src/lib/devDate";
import { apiIngredientToCatalogItem, enrichCatalogItem } from "../src/lib/foodSearch";
import {
  defaultWeightGramsForNewRow,
  formatQuantity,
  gramsFromQuantity,
  isItemMode,
  normalizeIngredient,
  quantityFromRow,
  type MealRow,
} from "../src/lib/ingredientServings";
import type { MacroColorKey } from "../src/lib/macroColors";
import {
  dailyTotalsFromMeals,
  formatCaloriesDisplay,
  formatGramMacroDisplay,
  ingredientById,
  mealTotals,
  roundMacrosForDisplay,
  rowMacros,
  type IngredientCatalogItem,
  type Meal,
} from "../src/lib/mealMacros";
import { mealOptionView } from "../src/lib/mealVariants";
import { type MealPlanDay } from "../src/lib/mealPlanDay";
import { useColors } from "../src/theme/ThemeContext";

const SAVE_DEBOUNCE_MS = 450;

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

const COL_FLEX = {
  name: 2.35,
  amount: 1.05,
  macro: 0.72,
  remove: 0.5,
} as const;

function macroSummaryItems(
  totals: ReturnType<typeof roundMacrosForDisplay>
): MacroSummaryItem[] {
  return MEAL_MACRO_PILLS.map(({ key, label, shortLabel, format }) => ({
    key,
    label,
    shortLabel,
    value: format(totals),
  }));
}

export default function DailyCalorieTrackerScreen() {
  const colors = useColors();
  const { width: screenWidth } = useWindowDimensions();
  const compact = screenWidth < 400;
  const tableFontSize = compact ? 12 : 14;
  const tableHeadFontSize = compact ? 11 : 12;

  const [date, setDate] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [meals, setMeals] = useState<Meal[]>(defaultLogMeals());
  const [catalog, setCatalog] = useState<IngredientCatalogItem[]>([]);
  const [targetPlan, setTargetPlan] = useState<MealPlanDay>("training");
  const [planMeals, setPlanMeals] = useState<Meal[]>([]);
  const [addingIngredientMealIndex, setAddingIngredientMealIndex] = useState<number | null>(null);
  const [replacingIngredient, setReplacingIngredient] = useState<{
    mealIndex: number;
    rowIndex: number;
  } | null>(null);
  const [planPickerMealIndex, setPlanPickerMealIndex] = useState<number | null>(null);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [loading, setLoading] = useState(true);
  const bootstrappedRef = useRef(false);
  const hydratingRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mealsRef = useRef(meals);
  const targetPlanRef = useRef(targetPlan);
  const dateRef = useRef(date);
  const maxDateRef = useRef(maxDate);

  mealsRef.current = meals;
  targetPlanRef.current = targetPlan;
  dateRef.current = date;
  maxDateRef.current = maxDate;

  const setStatus = (msg: string, isError = false) => {
    setHint(msg);
    setHintError(isError);
  };

  const markDirty = () => {
    dirtyRef.current = true;
  };

  const consumedTotals = useMemo(() => dailyTotalsFromMeals(meals, catalog), [meals, catalog]);
  const targetTotals = useMemo(
    () => dailyTotalsFromMeals(planMeals, catalog),
    [planMeals, catalog]
  );
  const hasPlanTarget = useMemo(
    () => planMeals.some((meal) => planMealHasFoods(meal)),
    [planMeals]
  );
  const planPickerOptions = useMemo(
    () => mealPlanPickerOptions(planMeals, catalog),
    [planMeals, catalog]
  );
  const hasPlanMealsToAdd = planPickerOptions.length > 0;

  const persistLog = useCallback(async () => {
    const dateStr = dateRef.current;
    const max = maxDateRef.current;
    if (!dateStr || dateStr > max) return;

    try {
      await apiFetch(`/daily-nutrition-log.php?date=${encodeURIComponent(dateStr)}`, {
        method: "POST",
        body: {
          meals: mealsRef.current.map(sanitizeMealForLogSave),
          targetPlan: targetPlanRef.current,
        },
      });
      dirtyRef.current = false;
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not save.", true);
    }
  }, []);

  const scheduleSave = useCallback(() => {
    if (hydratingRef.current || !dirtyRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void persistLog();
    }, SAVE_DEBOUNCE_MS);
  }, [persistLog]);

  useEffect(() => {
    scheduleSave();
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [meals, targetPlan, scheduleSave]);

  const loadCatalog = useCallback(async () => {
    const data = await apiFetch<{ ingredients: IngredientCatalogItem[] }>("/ingredients.php");
    const items = Array.isArray(data.ingredients) ? data.ingredients : [];
    const normalized = items
      .map((ing) => apiIngredientToCatalogItem(ing))
      .filter((ing): ing is IngredientCatalogItem => ing != null);
    if (normalized.length === 0) {
      throw new Error("Ingredient database is empty.");
    }
    return normalized;
  }, []);

  const loadCheckInTarget = useCallback(async (dateStr: string): Promise<MealPlanDay> => {
    try {
      const data = await apiFetch<{ entry: { trainedToday?: boolean | null } | null }>(
        `/daily-log.php?date=${encodeURIComponent(dateStr)}`
      );
      return targetPlanFromCheckIn(data.entry?.trainedToday);
    } catch {
      return "training";
    }
  }, []);

  const loadPlanTarget = useCallback(
    async (plan: MealPlanDay, cat: IngredientCatalogItem[]) => {
      const loaded = await loadPlanMealsForTarget(plan, cat, (path) => apiFetch(path));
      setPlanMeals(loaded);
    },
    []
  );

  const loadLogForDate = useCallback(
    async (dateStr: string, cat: IngredientCatalogItem[]) => {
      hydratingRef.current = true;
      dirtyRef.current = false;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      const data = await apiFetch<{
        entry: { meals?: unknown; targetPlan?: string } | null;
      }>(`/daily-nutrition-log.php?date=${encodeURIComponent(dateStr)}`);
      const entry = data.entry;
      if (entry?.meals) {
        setMeals(normalizeDailyLogFromApi(entry.meals));
      } else {
        setMeals(defaultLogMeals());
      }
      const plan =
        entry?.targetPlan === "rest" || entry?.targetPlan === "training"
          ? entry.targetPlan
          : await loadCheckInTarget(dateStr);
      setTargetPlan(plan);
      await loadPlanTarget(plan, cat);

      hydratingRef.current = false;
    },
    [loadCheckInTarget, loadPlanTarget]
  );

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const cat = await loadCatalog();
      setCatalog(cat);
      const today = await DevDate.todayISO();
      setMaxDate(today);
      setDate(today);
      await loadLogForDate(today, cat);
      setStatus("");
      bootstrappedRef.current = true;
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not load tracker.", true);
    } finally {
      setLoading(false);
    }
  }, [loadCatalog, loadLogForDate]);

  useFocusEffect(
    useCallback(() => {
      if (!bootstrappedRef.current) {
        void bootstrap();
      }
    }, [bootstrap])
  );

  const handleDateChange = async (next: string) => {
    setDate(next);
    setAddingIngredientMealIndex(null);
    setReplacingIngredient(null);
    setPlanPickerMealIndex(null);
    if (next > maxDate) {
      setStatus("You cannot log food for a future date.", true);
      return;
    }
    setLoading(true);
    try {
      await loadLogForDate(next, catalog);
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not load day.", true);
    } finally {
      setLoading(false);
    }
  };

  const handleTargetPlanChange = async (next: MealPlanDay) => {
    if (next === targetPlan) return;
    markDirty();
    setTargetPlan(next);
    try {
      await loadPlanTarget(next, catalog);
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not load plan target.", true);
    }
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

  const mutateMealRows = (mealIndex: number, updater: (rows: MealRow[]) => MealRow[]) => {
    markDirty();
    setMeals((prev) => {
      const next = [...prev];
      next[mealIndex] = { ...next[mealIndex], rows: updater(next[mealIndex].rows || []) };
      return next;
    });
  };

  const appendIngredient = (mealIndex: number, ingredient: IngredientCatalogItem) => {
    mergeCatalogItem(ingredient);
    mutateMealRows(mealIndex, (rows) => [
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
    mutateMealRows(mealIndex, (rows) => {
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

  const removeRow = (mealIndex: number, rowIndex: number) => {
    mutateMealRows(mealIndex, (rows) => {
      const nextRows = [...rows];
      nextRows.splice(rowIndex, 1);
      return nextRows;
    });
  };

  const updateRow = (mealIndex: number, rowIndex: number, patch: Partial<MealRow>) => {
    mutateMealRows(mealIndex, (rows) => {
      const nextRows = [...rows];
      nextRows[rowIndex] = { ...nextRows[rowIndex], ...patch };
      return nextRows;
    });
  };

  const updateMealName = (mealIndex: number, name: string) => {
    markDirty();
    setMeals((prev) => {
      const next = [...prev];
      next[mealIndex] = { ...next[mealIndex], name };
      return next;
    });
  };

  const addMeal = () => {
    if (meals.length >= MAX_LOG_MEALS) {
      setStatus(`You can add up to ${MAX_LOG_MEALS} meals.`, true);
      return;
    }
    markDirty();
    setMeals((prev) => [
      ...prev,
      { name: `Meal ${prev.length + 1}`, rows: [], activeOption: "primary" },
    ]);
  };

  const deleteMeal = (index: number) => {
    if (meals.length <= 1) {
      setStatus("At least one meal is required.", true);
      return;
    }
    const name = meals[index]?.name ?? "This meal";
    confirmAction(
      "Delete meal?",
      `Remove "${name}" and all logged foods?`,
      () => {
        markDirty();
        setMeals((prev) => prev.filter((_, i) => i !== index));
        setAddingIngredientMealIndex(null);
        setReplacingIngredient(null);
        setPlanPickerMealIndex(null);
      },
      { confirmLabel: "Delete" }
    );
  };

  const addMealFromPlan = (logMealIndex: number, selection: MealPlanPickerOption) => {
    const planMeal = planMeals[selection.planMealIndex];
    if (!planMeal) {
      setStatus(
        `That meal is no longer in your ${targetPlan === "training" ? "training" : "rest"} day plan.`,
        true
      );
      return;
    }
    const view = mealOptionView(planMeal, selection.option);
    if (view.rows.length === 0) {
      setStatus(`"${view.name}" in your plan has no foods yet.`, true);
      return;
    }

    markDirty();
    setMeals((prev) => {
      const next = [...prev];
      const current = next[logMealIndex];
      next[logMealIndex] = {
        ...current,
        name: view.name,
        rows: [
          ...(current.rows || []),
          ...view.rows.map((row) => ({
            ingredientId: row.ingredientId,
            weightGrams: row.weightGrams,
          })),
        ],
        activeOption: "primary",
      };
      return next;
    });
    setAddingIngredientMealIndex(null);
    setReplacingIngredient(null);
    setPlanPickerMealIndex(null);
    setStatus("");
  };

  return (
    <Screen>
      <AppHeader
        title="Daily Calorie Tracker"
        subtitle="Log what you eat and compare to your plan"
        back
      />

      <Card style={styles.topCard}>
        <View style={styles.topRow}>
          <View style={styles.dateBlock}>
            <MutedText style={styles.inlineLabel}>Date</MutedText>
            <CheckInDateField value={date} maxDate={maxDate} onChange={(v) => void handleDateChange(v)} />
          </View>
        </View>
        <CalorieProgressSummary
          compact
          consumed={consumedTotals}
          target={hasPlanTarget ? targetTotals : null}
        />
        <View style={styles.dayToggleBlock}>
          <MealPlanDayToggle compact value={targetPlan} onChange={(v) => void handleTargetPlanChange(v)} />
        </View>
        {hint ? <MutedText error={hintError} style={{ marginTop: 6 }}>{hint}</MutedText> : null}
      </Card>

      {!loading &&
        meals.map((meal, mealIndex) => {
          const rows = meal.rows || [];
          const t = roundMacrosForDisplay(mealTotals(meal, catalog));
          const isAdding = addingIngredientMealIndex === mealIndex;
          const canAddFromPlan = hasPlanMealsToAdd;
          return (
            <Card key={mealIndex}>
              <View style={styles.mealHeader}>
                <TextInput
                  style={[
                    styles.mealNameInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                    },
                  ]}
                  value={meal.name}
                  onChangeText={(text) => updateMealName(mealIndex, text)}
                  autoCorrect={false}
                  autoCapitalize="words"
                />
                <Pressable
                  onPress={() => deleteMeal(mealIndex)}
                  accessibilityRole="button"
                  accessibilityLabel="Delete meal"
                  style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
                >
                  <Text style={{ color: colors.muted, fontSize: 13 }}>Delete</Text>
                </Pressable>
              </View>

              <MacroSummaryGrid items={macroSummaryItems(t)} variant="meal" />

              {rows.length === 0 && !isAdding ? (
                <MutedText>No foods logged yet.</MutedText>
              ) : (
                <View style={styles.table}>
                  <View style={[styles.tableRow, styles.tableHead]}>
                    <Text
                      style={[
                        styles.colName,
                        styles.tableHeadCell,
                        { color: colors.muted, fontSize: tableHeadFontSize },
                      ]}
                    >
                      Food
                    </Text>
                    <Text
                      style={[
                        styles.colAmount,
                        styles.tableHeadCell,
                        styles.tableHeadCenter,
                        { color: colors.muted, fontSize: tableHeadFontSize },
                      ]}
                    >
                      Amt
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
                    <View style={styles.colRemove} />
                  </View>
                  {rows.map((row, rowIndex) => {
                    const ing = ingredientById(catalog, row.ingredientId);
                    const rm = rowMacros(row, catalog);
                    return (
                      <View
                        key={rowIndex}
                        style={[styles.tableRow, { borderColor: colors.border }]}
                      >
                        <View style={styles.colName}>
                          <InlineIngredientField
                            ingredientName={ing?.name ?? "Unknown"}
                            active={
                              replacingIngredient?.mealIndex === mealIndex &&
                              replacingIngredient?.rowIndex === rowIndex
                            }
                            onActivate={() =>
                              setReplacingIngredient({ mealIndex, rowIndex })
                            }
                            onSelect={(item) => replaceIngredient(mealIndex, rowIndex, item)}
                            onClose={() => setReplacingIngredient(null)}
                            fontSize={tableFontSize}
                          />
                        </View>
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
                            {isItemMode(ing) ? normalizeIngredient(ing).itemLabel : "g"}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.colMacro,
                            styles.tableCell,
                            styles.tableCellCenter,
                            { color: colors.text, fontSize: tableFontSize },
                          ]}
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
                        >
                          {formatGramMacroDisplay(rm.fat)}
                        </Text>
                        <Pressable
                          onPress={() => removeRow(mealIndex, rowIndex)}
                          style={[styles.colRemove, styles.removeBtn]}
                          accessibilityRole="button"
                          accessibilityLabel="Remove food"
                        >
                          <Text style={{ color: colors.muted, fontSize: 18 }}>×</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}

              {isAdding ? (
                <View style={styles.addFoodField}>
                  <InlineIngredientField
                    ingredientName=""
                    active
                    onActivate={() => {}}
                    onSelect={(item) => appendIngredient(mealIndex, item)}
                    onClose={() => setAddingIngredientMealIndex(null)}
                  />
                </View>
              ) : (
                <View style={styles.mealActions}>
                  <Pressable
                    onPress={() => {
                      setReplacingIngredient(null);
                      setAddingIngredientMealIndex(mealIndex);
                    }}
                    style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
                  >
                    <Text style={{ color: colors.accent, fontWeight: "600" }}>+ Add food</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setReplacingIngredient(null);
                      setAddingIngredientMealIndex(null);
                      setPlanPickerMealIndex(mealIndex);
                    }}
                    disabled={!canAddFromPlan}
                    style={({ pressed }) => [
                      { opacity: !canAddFromPlan ? 0.4 : pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={{ color: colors.accent, fontWeight: "600" }}>
                      Add from meal plan
                    </Text>
                  </Pressable>
                </View>
              )}
            </Card>
          );
        })}

      {!loading ? (
        <Card>
          <GhostButton title="+ Add meal" onPress={addMeal} />
        </Card>
      ) : null}

      <MealPlanPickerModal
        visible={planPickerMealIndex !== null}
        options={planPickerOptions}
        targetPlan={targetPlan}
        mealSlotLabel={
          planPickerMealIndex != null ? meals[planPickerMealIndex]?.name : undefined
        }
        onSelect={(option) => {
          if (planPickerMealIndex != null) {
            addMealFromPlan(planPickerMealIndex, option);
          }
        }}
        onClose={() => setPlanPickerMealIndex(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topCard: {
    gap: 10,
    paddingVertical: 12,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  dateBlock: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  inlineLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  dayToggleBlock: {
    marginTop: 2,
  },
  mealHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 4,
  },
  mealNameInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    fontWeight: "600",
  },
  mealActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginTop: 8,
  },
  table: { marginTop: 8 },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 6,
    gap: 4,
  },
  tableHead: { borderBottomWidth: 1, paddingBottom: 8 },
  tableHeadCell: { fontWeight: "600" },
  tableHeadCenter: { textAlign: "center" },
  tableCell: { fontWeight: "500" },
  tableCellCenter: { textAlign: "center" },
  colName: { flex: COL_FLEX.name },
  colAmount: { flex: COL_FLEX.amount },
  colMacro: { flex: COL_FLEX.macro },
  colRemove: { flex: COL_FLEX.remove, alignItems: "center" },
  qtyCell: { flexDirection: "row", alignItems: "center", gap: 4 },
  qtyInput: {
    flex: 1,
    minWidth: 44,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
    textAlign: "center",
  },
  removeBtn: { justifyContent: "center" },
  addFoodField: { marginTop: 8 },
});

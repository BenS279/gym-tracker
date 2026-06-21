import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchClientDayMeals,
  fetchClientIngredients,
  fetchCoachMealTemplates,
  fetchCoachNutritionDayTemplates,
  saveClientDayMeals,
  saveCoachMealTemplate,
  saveCoachNutritionDayTemplate,
} from "../../api";
import { apiIngredientToCatalogItem } from "../../lib/nutrition/foodSearch";
import {
  defaultWeightGramsForNewRow,
  formatQuantity,
  formatQuantityDisplay,
  gramsFromQuantity,
  isItemMode,
  normalizeIngredient,
  quantityFromRow,
  type MealRow,
} from "../../lib/nutrition/ingredientServings";
import {
  applyMealTemplate,
  mealHasTemplateContent,
  normalizeMealTemplates,
  type MealTemplate,
} from "../../lib/nutrition/mealTemplates";
import {
  dailyTotalsFromMeals,
  formatCaloriesDisplay,
  formatGramMacroDisplay,
  ingredientById,
  roundMacrosForDisplay,
  rowMacros,
  slotTotals,
  type IngredientCatalogItem,
  type Meal,
} from "../../lib/nutrition/mealMacros";
import { mealOptionView, resolveActiveOption, sanitizeMealForSave, hasAlternative, type MealOptionKey } from "../../lib/nutrition/mealVariants";
import {
  cloneMealsFromDayTemplate,
  dayHasTemplateContent,
  normalizeNutritionDayTemplates,
  type NutritionDayTemplate,
} from "../../lib/nutrition/nutritionDayTemplates";
import {
  defaultMealsFromCatalog,
  MEAL_PLAN_DAY_LABELS,
  type MealPlanDay,
} from "../../lib/nutrition/mealPlanDay";
import { MAX_MEALS, MIN_MEALS, normalizeMealsFromApi } from "../../lib/nutrition/normalizeMeals";
import { InlineIngredientSearch } from "./InlineIngredientSearch";
import { MealOptionPicker } from "./MealOptionPicker";
import { MealTemplatePickerModal } from "./MealTemplatePickerModal";
import { NutritionDayTemplatePickerModal } from "./NutritionDayTemplatePickerModal";
import { SaveTemplateNameModal } from "./SaveTemplateNameModal";

type Props = {
  clientId: string;
  planDay: MealPlanDay;
};

type SaveTemplateMode = "meal" | "day";

export function ClientMealPlanEditor({ clientId, planDay }: Props) {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [catalog, setCatalog] = useState<IngredientCatalogItem[]>([]);
  const [mealTemplates, setMealTemplates] = useState<MealTemplate[]>([]);
  const [dayTemplates, setDayTemplates] = useState<NutritionDayTemplate[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [addingToMeal, setAddingToMeal] = useState<number | null>(null);
  const [replacing, setReplacing] = useState<{ mealIndex: number; rowIndex: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [templateBusy, setTemplateBusy] = useState(false);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [mealTemplatePickerIndex, setMealTemplatePickerIndex] = useState<number | null>(null);
  const [dayTemplatePickerOpen, setDayTemplatePickerOpen] = useState(false);
  const [saveTemplateMode, setSaveTemplateMode] = useState<SaveTemplateMode | null>(null);
  const [saveTemplateMealIndex, setSaveTemplateMealIndex] = useState<number | null>(null);

  const totals = useMemo(() => dailyTotalsFromMeals(meals, catalog), [meals, catalog]);
  const totalsDisplay = useMemo(() => roundMacrosForDisplay(totals), [totals]);

  const refreshTemplates = useCallback(async () => {
    const [mealRes, dayRes] = await Promise.all([
      fetchCoachMealTemplates().catch(() => ({ templates: [] })),
      fetchCoachNutritionDayTemplates().catch(() => ({ templates: [] })),
    ]);
    setMealTemplates(normalizeMealTemplates(mealRes.templates));
    setDayTemplates(normalizeNutritionDayTemplates(dayRes.templates));
  }, []);

  const mergeCatalogItem = useCallback((ingredient: IngredientCatalogItem) => {
    const id = Number(ingredient.id);
    setCatalog((prev) => {
      if (prev.some((item) => Number(item.id) === id)) {
        return prev.map((item) => (Number(item.id) === id ? ingredient : item));
      }
      return [...prev, ingredient].sort((a, b) =>
        (a.name ?? "").localeCompare(b.name ?? "", undefined, { sensitivity: "base" })
      );
    });
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setHint("");
    setHintError(false);
    try {
      const ingRes = await fetchClientIngredients(clientId);
      const rawList = Array.isArray(ingRes.ingredients) ? ingRes.ingredients : [];
      const items = rawList
        .map((row) => apiIngredientToCatalogItem(row))
        .filter((row): row is IngredientCatalogItem => row != null);
      if (items.length === 0) {
        throw new Error("Ingredient database is empty.");
      }
      setCatalog(items);
      const mealRes = await fetchClientDayMeals(clientId, planDay);
      const loaded = normalizeMealsFromApi(
        mealRes.meals,
        items,
        defaultMealsFromCatalog(items)
      );
      setMeals(
        loaded.map((m) => ({
          ...m,
          rows: [...m.rows],
          alternative: m.alternative
            ? { ...m.alternative, rows: [...m.alternative.rows] }
            : undefined,
        }))
      );
      setEditingIndex(null);
      setAddingToMeal(null);
      setReplacing(null);
      await refreshTemplates();
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load meals.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, [clientId, planDay, refreshTemplates]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const persistMeals = async (nextMeals: Meal[], message?: string) => {
    setSaving(true);
    try {
      await saveClientDayMeals(
        clientId,
        planDay,
        nextMeals.map(sanitizeMealForSave)
      );
      setMeals(nextMeals);
      if (message) {
        setHint(message);
        setHintError(false);
      }
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save meals.");
      setHintError(true);
      throw err;
    } finally {
      setSaving(false);
    }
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
          alternative: { ...meal.alternative, rows: updater(meal.alternative.rows) },
        };
      } else {
        next[mealIndex] = { ...meal, rows: updater(meal.rows) };
      }
      return next;
    });
  };

  const saveAll = async () => {
    try {
      await persistMeals(meals, `${MEAL_PLAN_DAY_LABELS[planDay]} saved.`);
      setEditingIndex(null);
      setAddingToMeal(null);
      setReplacing(null);
    } catch {
      /* hint set */
    }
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
  };

  const startAddingIngredient = (mealIndex: number) => {
    setReplacing(null);
    setAddingToMeal(mealIndex);
  };

  const selectMealOption = (mealIndex: number, option: MealOptionKey) => {
    const meal = meals[mealIndex];
    if (option === "alternative" && !meal?.alternative) return;

    const next = meals.map((m, i) =>
      i === mealIndex ? { ...m, activeOption: option } : m
    );
    setMeals(next);
    setReplacing(null);
    setAddingToMeal(null);

    if (editingIndex !== mealIndex) {
      void persistMeals(next).catch(() => {
        /* hint set in persistMeals */
      });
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
    setReplacing(null);
    setAddingToMeal(null);
  };

  const removeAlternativeMeal = (mealIndex: number) => {
    if (!window.confirm("Remove the alternative meal and its ingredients?")) return;
    setMeals((prev) => {
      const next = [...prev];
      const meal = next[mealIndex];
      next[mealIndex] = {
        ...meal,
        activeOption: "primary",
        alternative: undefined,
      };
      return next;
    });
    setReplacing(null);
    setAddingToMeal(null);
  };

  const swapMealIndices = (index: number, from: number, to: number) => {
    if (index === from) return to;
    if (index === to) return from;
    return index;
  };

  const moveMeal = (fromIndex: number, direction: -1 | 1) => {
    const toIndex = fromIndex + direction;
    if (toIndex < 0 || toIndex >= meals.length) return;

    setMeals((prev) => {
      const next = [...prev];
      [next[fromIndex], next[toIndex]] = [next[toIndex], next[fromIndex]];
      return next;
    });
    setEditingIndex((idx) => (idx == null ? null : swapMealIndices(idx, fromIndex, toIndex)));
    setAddingToMeal((idx) => (idx == null ? null : swapMealIndices(idx, fromIndex, toIndex)));
    setMealTemplatePickerIndex((idx) =>
      idx == null ? null : swapMealIndices(idx, fromIndex, toIndex)
    );
    setSaveTemplateMealIndex((idx) =>
      idx == null ? null : swapMealIndices(idx, fromIndex, toIndex)
    );
    setReplacing((current) => {
      if (!current) return null;
      return {
        ...current,
        mealIndex: swapMealIndices(current.mealIndex, fromIndex, toIndex),
      };
    });
  };

  const applyMealFromTemplate = (mealIndex: number, template: MealTemplate) => {
    setMeals((prev) => {
      const next = [...prev];
      next[mealIndex] = applyMealTemplate(next[mealIndex], template);
      return next;
    });
    setMealTemplatePickerIndex(null);
    setHint(`"${template.name}" applied. Tap Save all meals when ready.`);
    setHintError(false);
  };

  const applyDayFromTemplate = (template: NutritionDayTemplate) => {
    const nextMeals = cloneMealsFromDayTemplate(template);
    setMeals(nextMeals);
    setDayTemplatePickerOpen(false);
    setEditingIndex(null);
    setAddingToMeal(null);
    setReplacing(null);
    setHint(`"${template.name}" loaded. Tap Save all meals when ready.`);
    setHintError(false);
  };

  const openSaveMealTemplate = (mealIndex: number) => {
    const meal = meals[mealIndex];
    if (!mealHasTemplateContent(meal)) {
      setHint("Add at least one ingredient before saving a meal template.");
      setHintError(true);
      return;
    }
    setSaveTemplateMealIndex(mealIndex);
    setSaveTemplateMode("meal");
  };

  const openSaveDayTemplate = () => {
    if (!dayHasTemplateContent(meals)) {
      setHint("Add ingredients to at least one meal before saving a day template.");
      setHintError(true);
      return;
    }
    setSaveTemplateMealIndex(null);
    setSaveTemplateMode("day");
  };

  const saveTemplateDefaultName =
    saveTemplateMode === "meal" && saveTemplateMealIndex != null
      ? mealOptionView(meals[saveTemplateMealIndex]).name
      : `${MEAL_PLAN_DAY_LABELS[planDay]} template`;

  async function handleSaveTemplate(name: string) {
    setTemplateBusy(true);
    try {
      if (saveTemplateMode === "meal" && saveTemplateMealIndex != null) {
        const meal = sanitizeMealForSave(meals[saveTemplateMealIndex]);
        await saveCoachMealTemplate({ name, meal });
        setHint(`Meal template "${name}" saved to your library.`);
      } else if (saveTemplateMode === "day") {
        await saveCoachNutritionDayTemplate({
          name,
          planDay,
          meals: meals.map(sanitizeMealForSave),
        });
        setHint(`Day template "${name}" saved to your library.`);
      } else {
        return;
      }
      setHintError(false);
      setSaveTemplateMode(null);
      setSaveTemplateMealIndex(null);
      await refreshTemplates();
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save template.");
      setHintError(true);
    } finally {
      setTemplateBusy(false);
    }
  }

  if (loading) {
    return <p className="muted">Loading {MEAL_PLAN_DAY_LABELS[planDay].toLowerCase()}…</p>;
  }

  return (
    <div className="nutrition-editor-app workout-editor-app">
      <div className="nu-toolbar">
        <div className="nu-macro-grid">
          <div className="nu-macro-cell">
            <span className="nu-macro-label">Calories</span>
            <span className="nu-macro-value">{formatCaloriesDisplay(totalsDisplay.calories)} kcal</span>
          </div>
          <div className="nu-macro-cell">
            <span className="nu-macro-label">Protein</span>
            <span className="nu-macro-value">{formatGramMacroDisplay(totalsDisplay.protein)} g</span>
          </div>
          <div className="nu-macro-cell">
            <span className="nu-macro-label">Carbs</span>
            <span className="nu-macro-value">{formatGramMacroDisplay(totalsDisplay.carbs)} g</span>
          </div>
          <div className="nu-macro-cell">
            <span className="nu-macro-label">Fat</span>
            <span className="nu-macro-value">{formatGramMacroDisplay(totalsDisplay.fat)} g</span>
          </div>
        </div>
        <div className="nu-toolbar-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={saving || templateBusy}
            onClick={() => setDayTemplatePickerOpen(true)}
          >
            Load day template
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={saving || templateBusy}
            onClick={openSaveDayTemplate}
          >
            Save day as template
          </button>
          <button type="button" className="btn" disabled={saving} onClick={() => void saveAll()}>
            {saving ? "Saving…" : "Save all meals"}
          </button>
        </div>
      </div>
      {hint ? <p className={hintError ? "error" : "muted"}>{hint}</p> : null}

      {meals.map((meal, mealIndex) => {
        const isEditing = editingIndex === mealIndex;
        const view = mealOptionView(meal);
        const slot = roundMacrosForDisplay(slotTotals(meal, catalog));
        const activeOption = resolveActiveOption(meal);
        const nameFieldLabel =
          activeOption === "alternative" ? "Alternative meal name" : "Primary meal name";
        return (
          <div key={mealIndex} className={`nu-meal-card${isEditing ? " is-editing" : ""}`}>
            <div className="nu-meal-head">
              <div className="nu-meal-head-main">
                <p className="nu-meal-order">Meal {mealIndex + 1}</p>
                <MealOptionPicker
                  meal={meal}
                  onSelectOption={(option) => selectMealOption(mealIndex, option)}
                />
                <p className="we-muted">
                  {formatCaloriesDisplay(slot.calories)} kcal · P {formatGramMacroDisplay(slot.protein)} · C{" "}
                  {formatGramMacroDisplay(slot.carbs)} · F {formatGramMacroDisplay(slot.fat)}
                  {hasAlternative(meal) ? " · active option" : ""}
                </p>
              </div>
              <div className="nu-meal-head-actions">
                {meals.length > 1 ? (
                  <div className="we-day-reorder">
                    <button
                      type="button"
                      className="we-day-reorder-btn"
                      disabled={mealIndex === 0 || saving}
                      aria-label={`Move ${view.name} up`}
                      title="Move up"
                      onClick={() => moveMeal(mealIndex, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="we-day-reorder-btn"
                      disabled={mealIndex === meals.length - 1 || saving}
                      aria-label={`Move ${view.name} down`}
                      title="Move down"
                      onClick={() => moveMeal(mealIndex, 1)}
                    >
                      ↓
                    </button>
                  </div>
                ) : null}
                {!isEditing ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setAddingToMeal(null);
                      setReplacing(null);
                      setEditingIndex(mealIndex);
                    }}
                  >
                    Edit
                  </button>
                ) : (
                  <button
                    type="button"
                    className="we-done-btn"
                    onClick={() => {
                      setEditingIndex(null);
                      setAddingToMeal(null);
                      setReplacing(null);
                    }}
                  >
                    Done
                  </button>
                )}
              </div>
            </div>

            {isEditing ? (
              <div className="nu-meal-edit-options">
                {!hasAlternative(meal) ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => addAlternativeMeal(mealIndex)}
                  >
                    + Alternative
                  </button>
                ) : (
                  <button
                    type="button"
                    className="we-remove-link"
                    onClick={() => removeAlternativeMeal(mealIndex)}
                  >
                    Remove alternative
                  </button>
                )}
              </div>
            ) : null}

            {isEditing ? (
              <label className="we-field-label">
                {nameFieldLabel}
                <input
                  className="we-input"
                  value={view.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setMeals((prev) => {
                      const next = [...prev];
                      const m = next[mealIndex];
                      if (resolveActiveOption(m) === "alternative" && m.alternative) {
                        next[mealIndex] = {
                          ...m,
                          alternative: { ...m.alternative, name },
                        };
                      } else {
                        next[mealIndex] = { ...m, name };
                      }
                      return next;
                    });
                  }}
                />
              </label>
            ) : null}

            {view.rows.length === 0 && !isEditing ? (
              <p className="we-muted">No ingredients yet.</p>
            ) : view.rows.length > 0 || !isEditing ? (
              <table className="nu-ingredient-table">
                <thead>
                  <tr>
                    <th>Ingredient</th>
                    <th>Amount</th>
                    <th>Cal</th>
                    <th>P</th>
                    <th>C</th>
                    <th>F</th>
                    {isEditing ? <th /> : null}
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((row, rowIndex) => {
                    const ing = ingredientById(catalog, row.ingredientId);
                    const rm = rowMacros(row, catalog);
                    const isReplacing =
                      replacing?.mealIndex === mealIndex && replacing.rowIndex === rowIndex;
                    return (
                      <tr key={rowIndex}>
                        <td className="nu-ingredient-name-cell">
                          {isEditing && isReplacing ? (
                            <InlineIngredientSearch
                              clientId={clientId}
                              catalog={catalog}
                              active
                              onActivate={() => {}}
                              activateLabel={ing?.name ?? "Choose food"}
                              onSelect={(item) => {
                                mergeCatalogItem(item);
                                mutateActiveRows(mealIndex, (rows) => {
                                  const next = [...rows];
                                  const prevRow = next[rowIndex];
                                  next[rowIndex] = {
                                    ingredientId: Number(item.id),
                                    weightGrams:
                                      prevRow?.weightGrams > 0
                                        ? prevRow.weightGrams
                                        : defaultWeightGramsForNewRow(item),
                                  };
                                  return next;
                                });
                                setReplacing(null);
                              }}
                              onClose={() => setReplacing(null)}
                            />
                          ) : isEditing ? (
                            <button
                              type="button"
                              className="nu-ingredient-name-btn"
                              onClick={() => {
                                setAddingToMeal(null);
                                setReplacing({ mealIndex, rowIndex });
                              }}
                            >
                              {ing?.name ?? "Tap to choose"}
                            </button>
                          ) : (
                            ing?.name ?? "Unknown"
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <span className="nu-qty-wrap">
                              <input
                                className="we-input nu-qty-input"
                                inputMode="decimal"
                                value={formatQuantity(quantityFromRow(row, ing))}
                                onChange={(e) => {
                                  mutateActiveRows(mealIndex, (rows) => {
                                    const next = [...rows];
                                    next[rowIndex] = {
                                      ...next[rowIndex],
                                      weightGrams: gramsFromQuantity(e.target.value, ing),
                                    };
                                    return next;
                                  });
                                }}
                              />
                              <span className="we-muted">
                                {isItemMode(ing)
                                  ? normalizeIngredient(ing).itemLabel
                                  : "g"}
                              </span>
                            </span>
                          ) : (
                            formatQuantityDisplay(row, ing)
                          )}
                        </td>
                        <td>{Math.round(rm.calories)}</td>
                        <td>{formatGramMacroDisplay(rm.protein)}</td>
                        <td>{formatGramMacroDisplay(rm.carbs)}</td>
                        <td>{formatGramMacroDisplay(rm.fat)}</td>
                        {isEditing ? (
                          <td>
                            <button
                              type="button"
                              className="we-remove-link"
                              onClick={() =>
                                mutateActiveRows(mealIndex, (rows) => {
                                  const next = [...rows];
                                  next.splice(rowIndex, 1);
                                  return next;
                                })
                              }
                            >
                              Remove
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : null}

            {isEditing ? (
              <div className="nu-add-section">
                <InlineIngredientSearch
                  clientId={clientId}
                  catalog={catalog}
                  active={addingToMeal === mealIndex}
                  onActivate={() => startAddingIngredient(mealIndex)}
                  onSelect={(item) => {
                    appendIngredient(mealIndex, item);
                    setAddingToMeal(null);
                  }}
                  onClose={() => setAddingToMeal(null)}
                />
              </div>
            ) : null}

            {isEditing ? (
              <div className="nu-meal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving}
                  onClick={() =>
                    void persistMeals(meals, `${view.name} saved.`).then(() => {
                      setEditingIndex(null);
                      setAddingToMeal(null);
                      setReplacing(null);
                    })
                  }
                >
                  Save meal
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={templateBusy}
                  onClick={() => setMealTemplatePickerIndex(mealIndex)}
                >
                  Load template
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={templateBusy}
                  onClick={() => openSaveMealTemplate(mealIndex)}
                >
                  Save as template
                </button>
                {meals.length > MIN_MEALS ? (
                  <button
                    type="button"
                    className="we-remove-link"
                    onClick={() => {
                      if (
                        !window.confirm(
                          `Remove "${view.name}" and all ingredients?`
                        )
                      ) {
                        return;
                      }
                      const next = meals.filter((_, i) => i !== mealIndex);
                      void persistMeals(next, "Meal deleted.");
                      setEditingIndex(null);
                    }}
                  >
                    Delete meal
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}

      <button
        type="button"
        className="btn btn-secondary"
        disabled={saving || meals.length >= MAX_MEALS}
        onClick={() => {
          const next = [...meals, { name: `Meal ${meals.length + 1}`, rows: [] }];
          void persistMeals(next, "Meal added.").then(() =>
            setEditingIndex(next.length - 1)
          );
        }}
      >
        + Add meal
      </button>

      <MealTemplatePickerModal
        open={mealTemplatePickerIndex != null}
        templates={mealTemplates}
        mealSlotLabel={
          mealTemplatePickerIndex != null
            ? mealOptionView(meals[mealTemplatePickerIndex]).name
            : undefined
        }
        onSelect={(template) => {
          if (mealTemplatePickerIndex != null) {
            applyMealFromTemplate(mealTemplatePickerIndex, template);
          }
        }}
        onClose={() => setMealTemplatePickerIndex(null)}
      />

      <NutritionDayTemplatePickerModal
        open={dayTemplatePickerOpen}
        planDay={planDay}
        templates={dayTemplates}
        onSelect={applyDayFromTemplate}
        onClose={() => setDayTemplatePickerOpen(false)}
      />

      <SaveTemplateNameModal
        open={saveTemplateMode != null}
        title={saveTemplateMode === "day" ? "Save day template" : "Save meal template"}
        description={
          saveTemplateMode === "day"
            ? `Save this ${MEAL_PLAN_DAY_LABELS[planDay].toLowerCase()} to your coach library.`
            : "Save this meal to your coach library for reuse on other clients."
        }
        defaultName={saveTemplateDefaultName}
        busy={templateBusy}
        onClose={() => {
          if (templateBusy) return;
          setSaveTemplateMode(null);
          setSaveTemplateMealIndex(null);
        }}
        onSave={handleSaveTemplate}
      />
    </div>
  );
}

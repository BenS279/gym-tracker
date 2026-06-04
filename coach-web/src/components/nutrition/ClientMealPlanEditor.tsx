import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchClientDayMeals,
  fetchClientIngredients,
  saveClientDayMeals,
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
import { mealOptionView, resolveActiveOption, sanitizeMealForSave } from "../../lib/nutrition/mealVariants";
import {
  defaultMealsFromCatalog,
  MEAL_PLAN_DAY_LABELS,
  type MealPlanDay,
} from "../../lib/nutrition/mealPlanDay";
import { MAX_MEALS, MIN_MEALS, normalizeMealsFromApi } from "../../lib/nutrition/normalizeMeals";
import { InlineIngredientSearch } from "./InlineIngredientSearch";

type Props = {
  clientId: string;
  planDay: MealPlanDay;
};

export function ClientMealPlanEditor({ clientId, planDay }: Props) {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [catalog, setCatalog] = useState<IngredientCatalogItem[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [addingToMeal, setAddingToMeal] = useState<number | null>(null);
  const [replacing, setReplacing] = useState<{ mealIndex: number; rowIndex: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);

  const totals = useMemo(() => dailyTotalsFromMeals(meals, catalog), [meals, catalog]);
  const totalsDisplay = useMemo(() => roundMacrosForDisplay(totals), [totals]);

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
      setMeals(loaded.map((m) => ({ ...m, rows: [...m.rows] })));
      setEditingIndex(null);
      setAddingToMeal(null);
      setReplacing(null);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load meals.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, [clientId, planDay]);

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
        <button
          type="button"
          className="btn"
          disabled={saving}
          onClick={() => void saveAll()}
        >
          {saving ? "Saving…" : "Save all meals"}
        </button>
      </div>
      {hint ? <p className={hintError ? "error" : "muted"}>{hint}</p> : null}

      {meals.map((meal, mealIndex) => {
        const isEditing = editingIndex === mealIndex;
        const view = mealOptionView(meal);
        const slot = roundMacrosForDisplay(slotTotals(meal, catalog));
        return (
          <div key={mealIndex} className={`nu-meal-card${isEditing ? " is-editing" : ""}`}>
            <div className="nu-meal-head">
              <div>
                <h4 className="nu-meal-title">{view.name}</h4>
                <p className="we-muted">
                  {formatCaloriesDisplay(slot.calories)} kcal · P {formatGramMacroDisplay(slot.protein)} · C{" "}
                  {formatGramMacroDisplay(slot.carbs)} · F {formatGramMacroDisplay(slot.fat)}
                </p>
              </div>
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

            {isEditing ? (
              <label className="we-field-label">
                Meal name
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
    </div>
  );
}

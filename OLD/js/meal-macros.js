(function (global) {
  function toNumber(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  function ingredientById(catalog, id) {
    return catalog.find((x) => Number(x.id) === Number(id)) || null;
  }

  function rowMacros(row, catalog) {
    const ingredient = ingredientById(catalog, row.ingredientId);
    if (!ingredient) return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    const ratio = Math.max(0, toNumber(row.weightGrams)) / 100;
    return {
      calories: ratio * toNumber(ingredient.kcalPer100g),
      protein: ratio * toNumber(ingredient.proteinPer100g),
      carbs: ratio * toNumber(ingredient.carbsPer100g),
      fat: ratio * toNumber(ingredient.fatPer100g),
    };
  }

  function mealTotals(meal, catalog) {
    return (meal.rows || []).reduce(
      (acc, row) => {
        const m = rowMacros(row, catalog);
        acc.calories += m.calories;
        acc.protein += m.protein;
        acc.carbs += m.carbs;
        acc.fat += m.fat;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }

  function dailyTotalsFromMeals(meals, catalog) {
    if (!Array.isArray(meals)) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    }
    return meals.reduce(
      (acc, meal) => {
        const t = mealTotals(meal, catalog);
        acc.calories += t.calories;
        acc.protein += t.protein;
        acc.carbs += t.carbs;
        acc.fat += t.fat;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }

  global.MealMacros = {
    dailyTotalsFromMeals,
    mealTotals,
    rowMacros,
  };
})(window);

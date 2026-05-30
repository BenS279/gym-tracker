/**
 * Serving units for meal ingredients: grams (default) or count (e.g. 1 bar = 36g).
 * Meal rows always store effective weight in weightGrams; macros use per-100g values.
 */
const IngredientServings = (function () {
  function toNumber(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  function normalizeIngredient(ing) {
    if (!ing || typeof ing !== "object") {
      return { trackMode: "grams", gramsPerItem: 0, itemLabel: "" };
    }
    const trackMode = ing.trackMode === "items" ? "items" : "grams";
    const gramsPerItem =
      trackMode === "items" ? Math.max(0, toNumber(ing.gramsPerItem)) : 0;
    const itemLabel =
      trackMode === "items"
        ? String(ing.itemLabel || "item").trim().slice(0, 40) || "item"
        : "";
    return { trackMode, gramsPerItem, itemLabel };
  }

  function isItemMode(ing) {
    const n = normalizeIngredient(ing);
    return n.trackMode === "items" && n.gramsPerItem > 0;
  }

  function effectiveGrams(row) {
    return Math.max(0, toNumber(row && row.weightGrams));
  }

  function quantityFromRow(row, ing) {
    const grams = effectiveGrams(row);
    if (!isItemMode(ing)) return grams;
    return grams / normalizeIngredient(ing).gramsPerItem;
  }

  function gramsFromQuantity(qty, ing) {
    const q = Math.max(0, toNumber(qty));
    if (!isItemMode(ing)) return q;
    return q * normalizeIngredient(ing).gramsPerItem;
  }

  function formatQuantity(qty) {
    const q = toNumber(qty);
    if (Math.abs(q - Math.round(q)) < 0.05) return String(Math.round(q));
    return String(Math.round(q * 10) / 10);
  }

  function formatQuantityDisplay(row, ing) {
    if (!isItemMode(ing)) return formatQuantity(effectiveGrams(row)) + "g";
    const qty = quantityFromRow(row, ing);
    const label = normalizeIngredient(ing).itemLabel;
    return formatQuantity(qty) + " " + label;
  }

  function amountColumnLabel() {
    return "Amount";
  }

  function defaultQuantityForNewRow(ing) {
    return isItemMode(ing) ? 1 : 100;
  }

  function defaultWeightGramsForNewRow(ing) {
    return gramsFromQuantity(defaultQuantityForNewRow(ing), ing);
  }

  function inputStep(ing) {
    return isItemMode(ing) ? "1" : "1";
  }

  function sanitizeServingPayload(item) {
    const id = Number(item && item.id);
    if (!Number.isFinite(id) || id <= 0) return null;

    const trackMode = item && item.trackMode === "items" ? "items" : "grams";
    if (trackMode === "grams") {
      return { id, trackMode: "grams", gramsPerItem: null, itemLabel: null };
    }

    const gramsPerItem = toNumber(item.gramsPerItem);
    if (gramsPerItem <= 0) return null;

    const itemLabel = String(item.itemLabel || "item").trim().slice(0, 40) || "item";
    return { id, trackMode: "items", gramsPerItem, itemLabel };
  }

  return {
    normalizeIngredient,
    isItemMode,
    effectiveGrams,
    quantityFromRow,
    gramsFromQuantity,
    formatQuantity,
    formatQuantityDisplay,
    amountColumnLabel,
    defaultQuantityForNewRow,
    defaultWeightGramsForNewRow,
    inputStep,
    sanitizeServingPayload,
  };
})();

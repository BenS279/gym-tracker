import assert from "node:assert/strict";
import { ingredientFromCatalogRow } from "./catalog-ingredient.js";

const mars = ingredientFromCatalogRow({
  id: 1,
  name: "Mars Bar",
  kcal_per_100g: "450",
  protein_per_100g: "4",
  carbs_per_100g: "70",
  fat_per_100g: "17",
  track_mode: "items",
  grams_per_item: "51",
  item_label: "bar",
});

assert.equal(mars.trackMode, "items");
assert.equal(mars.gramsPerItem, 51);
assert.equal(mars.itemLabel, "bar");
assert.ok(mars.kcalPerItem != null && mars.kcalPerItem > 0);

const itemsWithoutGrams = ingredientFromCatalogRow({
  id: 2,
  name: "Mars Bar",
  kcal_per_100g: "450",
  protein_per_100g: "4",
  carbs_per_100g: "70",
  fat_per_100g: "17",
  track_mode: "items",
  grams_per_item: null,
  item_label: null,
});

assert.equal(itemsWithoutGrams.trackMode, "grams");
assert.equal(itemsWithoutGrams.gramsPerItem, null);

const yogurt = ingredientFromCatalogRow({
  id: 4,
  name: "Arla Skyr Icelandic Style Yogurt",
  kcal_per_100g: "63",
  protein_per_100g: "11",
  carbs_per_100g: "4",
  fat_per_100g: "0",
  track_mode: "grams",
  grams_per_item: null,
  item_label: null,
});

assert.equal(yogurt.trackMode, "grams");
assert.equal(yogurt.gramsPerItem, null);

const oats = ingredientFromCatalogRow({
  id: 3,
  name: "Rolled oats",
  kcal_per_100g: "370",
  protein_per_100g: "13",
  carbs_per_100g: "60",
  fat_per_100g: "7",
  track_mode: "grams",
  grams_per_item: null,
  item_label: null,
});

assert.equal(oats.trackMode, "grams");
assert.equal(oats.gramsPerItem, null);

console.log("catalog-ingredient tests passed");

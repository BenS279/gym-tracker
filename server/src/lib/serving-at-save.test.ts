import assert from "node:assert/strict";
import { resolveServingAtSave } from "./serving-at-save.js";

const barName = "Kellogg's Squares Bar";

const explicitGrams = resolveServingAtSave({
  name: barName,
  trackMode: "grams",
});

assert.equal(explicitGrams.trackMode, "grams");
assert.equal(explicitGrams.gramsPerItem, null);
assert.equal(explicitGrams.itemLabel, null);

const explicitItems = resolveServingAtSave({
  name: barName,
  trackMode: "items",
  gramsPerItem: 36,
  itemLabel: "bar",
});

assert.equal(explicitItems.trackMode, "items");
assert.equal(explicitItems.gramsPerItem, 36);
assert.equal(explicitItems.itemLabel, "bar");

console.log("serving-at-save tests passed");

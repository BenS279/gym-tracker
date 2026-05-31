import assert from "node:assert/strict";
import {
  detectPackCount,
  inferServingFromProductName,
  parseItemServing,
} from "./item-serving.js";

const macros = { kcalPer100g: 440, proteinPer100g: 4, carbsPer100g: 70, fatPer100g: 14 };

const packName =
  "Kellogg's Rice Krispies Squares gooey marshmallow, (Pack of 4)";

const serving = parseItemServing({
  productName: packName,
  servingSize: "36 g",
  servingQuantity: 36,
  productQuantity: 4,
  nutriments: { "energy-kcal_serving": 158, "energy-kcal_100g": 440 },
  macrosPer100g: macros,
});

assert.equal(serving.trackMode, "items");
assert.equal(serving.gramsPerItem, 36);
assert.equal(serving.itemLabel, "bar");
assert.equal(serving.packCount, 4);
assert.ok(serving.cleanName.toLowerCase().includes("squares"));
assert.ok(!serving.cleanName.toLowerCase().includes("pack of 4"));

assert.equal(detectPackCount("Snack bars x4"), 4);

const minceServing = parseItemServing({
  productName: "Tesco 5% fat steak mince",
  servingSize: "100 g",
  servingQuantity: 100,
  nutriments: { "energy-kcal_100g": 165, "energy-kcal_serving": 165 },
  macrosPer100g: { kcalPer100g: 165, proteinPer100g: 21, carbsPer100g: 0, fatPer100g: 8 },
});
assert.equal(minceServing.trackMode, "grams");
assert.equal(minceServing.gramsPerItem, null);

const squaresBar = parseItemServing({
  productName: "Cadbury Dairy Milk squares bar",
  servingSize: "27 g",
  servingQuantity: 27,
  nutriments: { "energy-kcal_100g": 534, "energy-kcal_serving": 144 },
  macrosPer100g: { kcalPer100g: 534, proteinPer100g: 7, carbsPer100g: 57, fatPer100g: 30 },
});
assert.equal(squaresBar.trackMode, "items");
assert.equal(squaresBar.gramsPerItem, 27);
assert.equal(squaresBar.itemLabel, "bar");

const luckyCharms = parseItemServing({
  productName: "General Mills Lucky Charms cereal",
  servingSize: "36 g",
  servingQuantity: 36,
  nutriments: { "energy-kcal_100g": 390, "energy-kcal_serving": 140 },
  macrosPer100g: { kcalPer100g: 390, proteinPer100g: 7, carbsPer100g: 83, fatPer100g: 4 },
});
assert.equal(luckyCharms.trackMode, "grams");
assert.equal(luckyCharms.gramsPerItem, null);

const banana = parseItemServing({
  productName: "Banana",
  servingSize: "120 g",
  servingQuantity: 120,
  macrosPer100g: { kcalPer100g: 89, proteinPer100g: 1, carbsPer100g: 23, fatPer100g: 0 },
});
assert.equal(banana.trackMode, "grams");

const hulaHoops = parseItemServing({
  productName: "Walkers Hula Hoops Ready Salted crisps",
  servingSize: "24 g",
  servingQuantity: 24,
  nutriments: { "energy-kcal_100g": 520, "energy-kcal_serving": 125 },
  macrosPer100g: { kcalPer100g: 520, proteinPer100g: 6, carbsPer100g: 60, fatPer100g: 28 },
});
assert.equal(hulaHoops.trackMode, "items");
assert.equal(hulaHoops.gramsPerItem, 24);
assert.equal(hulaHoops.itemLabel, "bag");

const marsBar = parseItemServing({
  productName: "Mars Mars bar",
  servingSize: "51 g",
  servingQuantity: 51,
  quantity: "1 x 51 g",
  nutriments: { "energy-kcal_100g": 448, "energy-kcal_serving": 228 },
  macrosPer100g: { kcalPer100g: 448, proteinPer100g: 4.5, carbsPer100g: 70, fatPer100g: 16 },
});
assert.equal(marsBar.trackMode, "items");
assert.equal(marsBar.gramsPerItem, 51);
assert.equal(marsBar.itemLabel, "bar");

const proteinBar = parseItemServing({
  productName: "Grenade Carb Killa protein bar",
  servingSize: "60 g",
  servingQuantity: 60,
  nutriments: { "energy-kcal_100g": 380, "energy-kcal_serving": 228 },
  macrosPer100g: { kcalPer100g: 380, proteinPer100g: 30, carbsPer100g: 35, fatPer100g: 12 },
});
assert.equal(proteinBar.trackMode, "items");
assert.equal(proteinBar.gramsPerItem, 60);

const marsNameOnly = parseItemServing({
  productName: "Mars",
  nutriments: { "energy-kcal_100g": 448, "energy-kcal_serving": 228 },
  macrosPer100g: { kcalPer100g: 448, proteinPer100g: 4.5, carbsPer100g: 70, fatPer100g: 16 },
});
assert.equal(marsNameOnly.trackMode, "items");
assert.ok(marsNameOnly.gramsPerItem != null && marsNameOnly.gramsPerItem > 0);

const cherryBakewellPack = parseItemServing({
  productName: "Mr Kipling Cherry Bakewells 6 Pack",
  servingSize: "Per bakewell (47g)",
  servingQuantity: 47,
  productQuantity: 6,
  nutriments: { "energy-kcal_100g": 423, "energy-kcal_serving": 199 },
  macrosPer100g: { kcalPer100g: 423, proteinPer100g: 5, carbsPer100g: 55, fatPer100g: 18 },
});
assert.equal(cherryBakewellPack.trackMode, "items");
assert.equal(cherryBakewellPack.gramsPerItem, 47);
assert.equal(cherryBakewellPack.itemLabel, "cake");

const cherryBakewell = parseItemServing({
  productName: "Mr Kipling Cherry Bakewell",
  servingSize: "47 g",
  servingQuantity: 47,
  nutriments: { "energy-kcal_100g": 420, "energy-kcal_serving": 198 },
  macrosPer100g: { kcalPer100g: 420, proteinPer100g: 5, carbsPer100g: 55, fatPer100g: 18 },
});
assert.equal(cherryBakewell.trackMode, "items");
assert.equal(cherryBakewell.gramsPerItem, 47);
assert.equal(cherryBakewell.itemLabel, "cake");

const cakeMix = parseItemServing({
  productName: "Betty Crocker cake mix",
  servingSize: "100 g",
  servingQuantity: 100,
  macrosPer100g: { kcalPer100g: 380, proteinPer100g: 5, carbsPer100g: 80, fatPer100g: 4 },
});
assert.equal(cakeMix.trackMode, "grams");

const sausageRoll = parseItemServing({
  productName: "Greggs sausage roll",
  servingSize: "103 g",
  servingQuantity: 103,
  nutriments: { "energy-kcal_100g": 320, "energy-kcal_serving": 330 },
  macrosPer100g: { kcalPer100g: 320, proteinPer100g: 9, carbsPer100g: 28, fatPer100g: 18 },
});
assert.equal(sausageRoll.trackMode, "items");
assert.equal(sausageRoll.itemLabel, "pastry");

const pitta = inferServingFromProductName("Wholemeal pitta bread");
assert.equal(pitta.trackMode, "items");
assert.ok(pitta.gramsPerItem != null && pitta.gramsPerItem >= 40 && pitta.gramsPerItem <= 80);

const baconMedallions = inferServingFromProductName("Smoked bacon medallions");
assert.equal(baconMedallions.trackMode, "items");
assert.ok(
  baconMedallions.gramsPerItem != null &&
    baconMedallions.gramsPerItem >= 20 &&
    baconMedallions.gramsPerItem <= 60
);

const slicedLoaf = inferServingFromProductName("Sliced white loaf");
assert.equal(slicedLoaf.trackMode, "grams");

console.log("item-serving tests passed");

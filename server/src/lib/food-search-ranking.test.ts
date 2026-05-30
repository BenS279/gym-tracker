import assert from "node:assert/strict";
import { scoreFoodRegisterName } from "./food-search-ranking.js";

const tokens = ["chicken", "breast"];
const phrase = "chicken breast";

const casseroled = scoreFoodRegisterName(
  "Chicken, breast, casseroled, meat and skin",
  tokens,
  phrase
);
const rawLight = scoreFoodRegisterName("Chicken, light meat, raw", tokens, phrase);
const coated = scoreFoodRegisterName("Chicken breast/steak, coated, baked", tokens, phrase);
const grilledPlain = scoreFoodRegisterName(
  "Chicken, breast, grilled without skin, meat only",
  tokens,
  phrase
);

assert.ok(rawLight > casseroled, "raw light meat should beat casseroled");
assert.ok(rawLight > coated, "raw light meat should beat coated steak");
assert.ok(rawLight > grilledPlain, "raw light meat should beat grilled for generic breast search");

console.log("food-search-ranking tests passed");

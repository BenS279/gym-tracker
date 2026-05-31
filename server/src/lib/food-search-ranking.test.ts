import assert from "node:assert/strict";
import { scoreFoodRegisterName } from "./food-search-ranking.js";
import { normalizeSearchTokens } from "./food-search-sql.js";

const tokens = normalizeSearchTokens("kellogs squares bar");
const phrase = tokens.join(" ");

const names = [
  "Kellogg's Rice Krispies Squares Chocolate Flavour",
  "Kellogg's Rice Krispies Squares Original",
  "Kellogg's Rice Krispies Squares Caramel Flavour",
  "Kellogg's Corn Flakes",
];

const scores = names.map((name) => ({
  name,
  score: scoreFoodRegisterName(name, tokens, phrase),
}));

const matched = scores.filter((s) => s.score > 100);
assert.ok(matched.length >= 3, `expected 3+ strong matches, got ${matched.length}`);
assert.ok(
  matched.some((s) => s.name.includes("Squares") && s.name.includes("Chocolate")),
  "chocolate squares should match"
);
assert.ok(
  matched.some((s) => s.name.includes("Squares") && s.name.includes("Original")),
  "original squares should match"
);

console.log("food-search-ranking tests passed");

import assert from "node:assert/strict";
import { buildSearchTokenWhere, normalizeSearchTokens } from "./food-search-sql.js";
import { scoreFoodRegisterName } from "./food-search-ranking.js";

const tokens = normalizeSearchTokens("kellogs squares bar");
const { whereSql, params } = buildSearchTokenWhere("name", tokens);

assert.ok(!whereSql.includes("bar"), "optional token bar must not be in SQL WHERE");
assert.ok(whereSql.includes("kellogs") || params.some((p) => p.includes("kellog")));
assert.ok(params.some((p) => p.includes("squares") || p.includes("square")));

const names = [
  "Kellogg's Rice Krispies Squares Chocolate Flavour",
  "Kellogg's Rice Krispies Squares Original",
  "Kellogg's Rice Krispies Squares Caramel Flavour",
  "Kellogg's Corn Flakes",
];

const phrase = tokens.join(" ");
const scores = names.map((name) => ({
  name,
  score: scoreFoodRegisterName(name, tokens, phrase),
}));

const squares = scores.filter(
  (s) => s.name.includes("Squares") && s.score > 100
);
assert.ok(squares.length >= 3, `expected 3+ squares variants, got ${squares.length}`);

const corn = scores.find((s) => s.name.includes("Corn Flakes"));
assert.ok(!corn || corn.score < 100, "corn flakes should not rank with squares query");

console.log("food-search-sql tests passed");

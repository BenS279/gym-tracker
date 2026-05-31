import assert from "node:assert/strict";
import { scoreFoodRegisterName } from "./food-search-ranking.js";
import { normalizeSearchTokens } from "./food-search-sql.js";

function scoreQuery(query: string, name: string): number {
  const tokens = normalizeSearchTokens(query);
  return scoreFoodRegisterName(name, tokens, tokens.join(" "));
}

const skimmedNames = [
  "Milk, skimmed, average",
  "Milk, skimmed, pasteurised, average",
  "Skimmed milk, pasteurised",
  "Milk, semi-skimmed, average",
  "Milk, semi skimmed, pasteurised, average",
  "SEMI SKIMMED MILK",
];

const scores = skimmedNames.map((name) => ({ name, score: scoreQuery("skimmed milk", name) }));
scores.sort((a, b) => b.score - a.score);

const best = scores[0];
const semi = scores.find((s) => /semi/i.test(s.name));

assert.ok(best && !/semi/i.test(best.name), `top result should be skimmed not semi, got ${best?.name}`);
assert.ok(
  semi && best && best.score > semi.score + 200,
  `skimmed should beat semi by 200+, got ${best?.score} vs ${semi?.score}`
);

const kelloggTokens = normalizeSearchTokens("kellogs squares bar");
const kelloggScores = [
  "Kellogg's Rice Krispies Squares Original",
  "Kellogg's Corn Flakes",
].map((name) => scoreFoodRegisterName(name, kelloggTokens, kelloggTokens.join(" ")));
assert.ok(kelloggScores[0] > kelloggScores[1] + 100);

console.log("food-search-relevance tests passed");
console.log("skimmed milk ranking:", scores.map((s) => `${s.score}\t${s.name}`).join("\n"));

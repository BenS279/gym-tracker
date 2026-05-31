/**
 * Rank CoFID / food_register names — exact user query beats similar products.
 */

import { partitionSearchTokens } from "./food-search-tokens.js";
import {
  coreTokenMatches,
  exactProductPhraseBonus,
  extraNameWordsPenalty,
  modifierConflictPenalty,
  normalizeHaystack,
  phraseMatchScore,
  tokenMatchQualityScore,
} from "./food-search-relevance.js";

const PREPARED_PENALTIES: { pattern: RegExp; penalty: number }[] = [
  { pattern: /\bcasseroled\b/i, penalty: 220 },
  { pattern: /\bcoated\b/i, penalty: 200 },
  { pattern: /\bbattered\b/i, penalty: 200 },
  { pattern: /\bdeep[\s-]?fried\b/i, penalty: 200 },
  { pattern: /\btakeaway\b/i, penalty: 200 },
  { pattern: /\bstir[\s-]?fried\b/i, penalty: 180 },
  { pattern: /\broasted\b/i, penalty: 140 },
  { pattern: /\bgrilled\b/i, penalty: 100 },
  { pattern: /\bbaked\b/i, penalty: 120 },
  { pattern: /\bfried\b/i, penalty: 150 },
  { pattern: /\bhomemade\b/i, penalty: 160 },
  { pattern: /\bfricassee\b/i, penalty: 180 },
  { pattern: /\bchasseur\b/i, penalty: 180 },
  { pattern: /\bsatay\b/i, penalty: 180 },
  { pattern: /\bcurry\b/i, penalty: 160 },
  { pattern: /\bbiryani\b/i, penalty: 160 },
  { pattern: /\bweighed with bone\b/i, penalty: 120 },
  { pattern: /\bmeat and skin\b/i, penalty: 80 },
  { pattern: /\bwith skin\b/i, penalty: 60 },
  { pattern: /\bskin only\b/i, penalty: 150 },
  { pattern: /\bcorn[\s-]?fed\b/i, penalty: 50 },
  { pattern: /\bfree[\s-]?range\b/i, penalty: 40 },
  { pattern: /\borganic\b/i, penalty: 40 },
  { pattern: /\bstrips\b/i, penalty: 90 },
  { pattern: /\bslices\b/i, penalty: 90 },
  { pattern: /\bportions\b/i, penalty: 100 },
  { pattern: /\bin white sauce\b/i, penalty: 150 },
];

const SIMPLE_BOOSTS: { pattern: RegExp; boost: number }[] = [
  { pattern: /\braw\b/i, boost: 200 },
  { pattern: /\bmeat only\b/i, boost: 70 },
  { pattern: /\bwithout skin\b/i, boost: 60 },
  { pattern: /\blight meat\b/i, boost: 50 },
  { pattern: /\baverage, raw\b/i, boost: 40 },
];

function requiredTokenMatches(tokenCount: number): number {
  if (tokenCount <= 1) return 1;
  if (tokenCount === 2) return 2;
  return tokenCount;
}

function optionalTokenSatisfied(hay: string, token: string, coreTokens: string[]): boolean {
  if (coreTokenMatches(hay, token)) return true;
  if (token === "bar" || token === "bars") {
    if (coreTokens.includes("squares") || coreTokens.includes("square")) {
      return /\bsquares?\b/.test(hay);
    }
    return /\b(bar|bars)\b/.test(hay);
  }
  return false;
}

function startsWithQueryBonus(hay: string, phrase: string): number {
  if (!phrase) return 0;
  if (hay.startsWith(phrase)) return 220;
  if (hay.startsWith(`${phrase},`)) return 200;
  return 0;
}

function shortNameBonus(name: string): number {
  const len = name.length;
  if (len <= 28) return 40;
  if (len <= 42) return 20;
  if (len >= 70) return -50;
  return 0;
}

function nameComplexityPenalty(name: string): number {
  const commas = (name.match(/,/g) || []).length;
  const words = name.split(/[\s,]+/).filter(Boolean).length;
  return commas * 35 + Math.max(0, words - 6) * 18;
}

export function scoreFoodRegisterName(
  name: string,
  tokens: string[],
  phrase: string
): number {
  if (tokens.length === 0) return 0;

  const { core, optional } = partitionSearchTokens(tokens);
  const hay = normalizeHaystack(name.trim());
  const coreMatched = core.filter((t) => coreTokenMatches(name, t)).length;
  const required = requiredTokenMatches(core.length);

  if (coreMatched < required) {
    if (coreMatched >= 1 && core.length >= 2) {
      return coreMatched * 40;
    }
    return 0;
  }

  const corePhrase = core.join(" ");
  const phraseLower = phrase.toLowerCase();

  let score = coreMatched * 100;
  score += tokenMatchQualityScore(name, core);
  score += phraseMatchScore(hay, phraseLower, core);
  score += phraseMatchScore(hay, corePhrase, core);
  score += exactProductPhraseBonus(hay, core);
  score += startsWithQueryBonus(hay, phraseLower);
  score += startsWithQueryBonus(hay, corePhrase);
  score += shortNameBonus(name);
  score -= modifierConflictPenalty(hay, core);
  score -= extraNameWordsPenalty(hay, core);

  for (const token of optional) {
    if (optionalTokenSatisfied(hay, token, core)) score += 25;
  }

  for (const { pattern, boost } of SIMPLE_BOOSTS) {
    if (pattern.test(name)) score += boost;
  }

  for (const { pattern, penalty } of PREPARED_PENALTIES) {
    if (pattern.test(name)) score -= penalty;
  }

  score -= nameComplexityPenalty(name);

  if (hay === phraseLower || hay === corePhrase) score += 1000;

  if (optional.includes("bar") && /\bsquares?\b/.test(hay) && core.includes("squares")) {
    score += 80;
  }

  if (tokens.includes("chicken") && tokens.includes("breast")) {
    const hasBreastTerm = coreTokenMatches(name, "breast") || /\blight meat\b/.test(hay);
    const hasChicken = coreTokenMatches(name, "chicken");
    if (hasChicken && hasBreastTerm) score += 120;
  }

  return Math.max(0, score);
}

/** @deprecated Use coreTokenMatches from food-search-relevance */
export function tokenMatches(hayRaw: string, token: string): boolean {
  return coreTokenMatches(hayRaw, token);
}

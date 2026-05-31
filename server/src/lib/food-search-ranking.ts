/**
 * Rank CoFID / food_register names for simple, generic ingredient searches.
 */

import { partitionSearchTokens } from "./food-search-tokens.js";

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

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeHaystack(name: string): string {
  return name.toLowerCase().replace(/[''\u2019]/g, "");
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < 4 || b.length < 4) return false;

  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  edits += a.length - i + (b.length - j);
  return edits <= 1;
}

function tokenMatches(hayRaw: string, token: string): boolean {
  const hay = normalizeHaystack(hayRaw);
  if (hay.includes(token)) return true;
  if (token.length > 4 && hay.includes(token.slice(0, -1))) return true;
  if (token.endsWith("s") && token.length > 3 && hay.includes(token.slice(0, -1))) return true;

  if (token.length >= 4) {
    for (const word of hay.split(/[^a-z0-9]+/)) {
      if (word.length >= 3 && editDistanceAtMostOne(token, word)) return true;
    }
  }
  return false;
}

function requiredTokenMatches(tokenCount: number): number {
  if (tokenCount <= 1) return 1;
  if (tokenCount === 2) return 2;
  return tokenCount;
}

function optionalTokenSatisfied(hay: string, token: string, coreTokens: string[]): boolean {
  if (tokenMatches(hay, token)) return true;
  if (token === "bar" || token === "bars") {
    if (coreTokens.includes("squares") || coreTokens.includes("square")) {
      return /\bsquares?\b/.test(hay);
    }
    return /\b(bar|bars)\b/.test(hay);
  }
  return false;
}

/** Food-specific token aliases (e.g. breast → light meat for chicken). */
function effectiveMatchedCount(hay: string, tokens: string[]): number {
  const { core, optional } = partitionSearchTokens(tokens);
  let matched = core.filter((t) => tokenMatches(hay, t)).length;
  matched += optional.filter((t) => optionalTokenSatisfied(hay, t, core)).length;

  if (tokens.includes("chicken") && tokens.includes("breast")) {
    const hasBreastTerm = tokenMatches(hay, "breast") || /\blight meat\b/.test(hay);
    const hasChicken = tokenMatches(hay, "chicken");
    if (hasChicken && hasBreastTerm) {
      matched = Math.max(matched, tokens.length);
    }
  }

  return matched;
}

function phraseMatchScore(hay: string, phrase: string): number {
  if (!phrase || phrase.length < 4) return 0;

  const normalizedPhrase = phrase.replace(/\s+/g, " ").trim();
  if (!hay.includes(normalizedPhrase)) return 0;

  const idx = hay.indexOf(normalizedPhrase);
  const before = idx > 0 ? hay[idx - 1] : " ";
  const after = hay[idx + normalizedPhrase.length] ?? " ";

  // Prefer "chicken breast" as a clean phrase, not "chicken breast/steak, coated".
  if (/^[\s,]/.test(after) || after === "") {
    return 500;
  }
  if (/[/,]/.test(after)) {
    return 120;
  }
  return 300;
}

function nameComplexityPenalty(name: string): number {
  const commas = (name.match(/,/g) || []).length;
  const words = name.split(/[\s,]+/).filter(Boolean).length;
  return commas * 35 + Math.max(0, words - 6) * 18;
}

function startsWithQueryBonus(hay: string, phrase: string): number {
  if (!phrase) return 0;
  if (hay.startsWith(phrase)) return 180;
  if (hay.startsWith(`${phrase},`)) return 160;
  return 0;
}

function shortNameBonus(name: string): number {
  const len = name.length;
  if (len <= 28) return 40;
  if (len <= 42) return 20;
  if (len >= 70) return -50;
  return 0;
}

export function scoreFoodRegisterName(
  name: string,
  tokens: string[],
  phrase: string
): number {
  if (tokens.length === 0) return 0;

  const { core, optional } = partitionSearchTokens(tokens);
  const hay = normalizeHaystack(name.trim());
  const coreMatched = core.filter((t) => tokenMatches(hay, t)).length;
  const required = requiredTokenMatches(core.length);

  if (coreMatched < required) {
    if (coreMatched >= 1 && core.length >= 2) {
      return coreMatched * 40;
    }
    return 0;
  }

  const matched = effectiveMatchedCount(hay, tokens);
  const corePhrase = core.join(" ");

  let score = coreMatched * 100 + optional.length * 10;
  score += phraseMatchScore(hay, phrase.toLowerCase());
  score += phraseMatchScore(hay, corePhrase.toLowerCase());
  score += startsWithQueryBonus(hay, phrase.toLowerCase());
  score += startsWithQueryBonus(hay, corePhrase.toLowerCase());
  score += shortNameBonus(name);

  for (const token of core) {
    if (!tokenMatches(hay, token)) continue;
    const re = new RegExp(`\\b${escapeRegExp(token)}\\b`, "i");
    score += re.test(name) ? 40 : 20;
  }
  for (const token of optional) {
    if (!optionalTokenSatisfied(hay, token, core)) continue;
    score += 25;
  }

  for (const { pattern, boost } of SIMPLE_BOOSTS) {
    if (pattern.test(name)) score += boost;
  }

  for (const { pattern, penalty } of PREPARED_PENALTIES) {
    if (pattern.test(name)) score -= penalty;
  }

  score -= nameComplexityPenalty(name);

  if (hay === phrase.toLowerCase() || hay === corePhrase.toLowerCase()) score += 1000;

  if (optional.includes("bar") && /\bsquares?\b/.test(hay) && core.includes("squares")) {
    score += 80;
  }

  return score;
}

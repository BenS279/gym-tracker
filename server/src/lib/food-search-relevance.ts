/**
 * Relevance helpers: exact phrase > qualifier conflicts > loose substring matches.
 */

export interface ModifierConflictRule {
  pattern: RegExp;
  whenTokens: string[];
  unlessTokens: string[];
  penalty: number;
}

/** Extra words in the product name the user did not search for (e.g. semi before skimmed). */
export const MODIFIER_CONFLICTS: ModifierConflictRule[] = [
  { pattern: /\bsemi[\s-]?skimmed\b/, whenTokens: ["skimmed"], unlessTokens: ["semi"], penalty: 550 },
  { pattern: /\bsemi[\s-]?skim\b/, whenTokens: ["skim"], unlessTokens: ["semi"], penalty: 550 },
  { pattern: /\bwhole[\s-]?milk\b/, whenTokens: ["skimmed"], unlessTokens: ["whole"], penalty: 450 },
  { pattern: /\bfull[\s-]?fat\b/, whenTokens: ["skimmed", "fat"], unlessTokens: ["full"], penalty: 400 },
  { pattern: /\blow[\s-]?fat\b/, whenTokens: ["fat"], unlessTokens: ["low"], penalty: 350 },
  { pattern: /\breduced[\s-]?fat\b/, whenTokens: ["fat"], unlessTokens: ["reduced"], penalty: 350 },
  { pattern: /\bdark[\s-]?chocolate\b/, whenTokens: ["chocolate", "milk"], unlessTokens: ["dark"], penalty: 400 },
  { pattern: /\bwhite[\s-]?chocolate\b/, whenTokens: ["chocolate", "milk"], unlessTokens: ["white"], penalty: 400 },
  { pattern: /\bchicken[\s-]?thigh\b/, whenTokens: ["breast"], unlessTokens: ["thigh"], penalty: 450 },
  { pattern: /\bchicken[\s-]?drumstick\b/, whenTokens: ["breast"], unlessTokens: ["drumstick"], penalty: 450 },
  { pattern: /\bchicken[\s-]?wing\b/, whenTokens: ["breast"], unlessTokens: ["wing"], penalty: 450 },
  { pattern: /\bground[\s-]?beef\b/, whenTokens: ["steak"], unlessTokens: ["ground"], penalty: 400 },
  { pattern: /\bminced[\s-]?beef\b/, whenTokens: ["steak"], unlessTokens: ["minced"], penalty: 400 },
];

/** Words that often appear in CoFID names but are not the product the user meant. */
const CONFLICTING_WORD_BEFORE: Record<string, string[]> = {
  skimmed: ["semi", "low"],
  skim: ["semi"],
  fat: ["low", "reduced", "full", "high"],
  milk: ["semi", "whole", "condensed", "evaporated", "coconut", "almond", "oat", "soya", "soy"],
  chocolate: ["dark", "white", "milk"],
  bread: ["garlic", "banana"],
};

/** CoFID-style filler — small penalty only. */
const COMMON_DESCRIPTOR_WORDS = new Set([
  "average",
  "raw",
  "fresh",
  "frozen",
  "dried",
  "uht",
  "pasteurised",
  "pasteurized",
  "homogenised",
  "homogenized",
  "weighed",
  "with",
  "without",
  "per",
  "100g",
  "100ml",
  "retail",
  "samples",
  "boiled",
  "fried",
  "grilled",
  "baked",
]);

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeHaystack(name: string): string {
  return name.toLowerCase().replace(/[''\u2019]/g, "");
}

export type TokenMatchKind = "none" | "substring" | "word" | "word-fuzzy";

export function classifyTokenMatch(hayRaw: string, token: string): TokenMatchKind {
  const hay = normalizeHaystack(hayRaw);
  const wordRe = new RegExp(`\\b${escapeRegExp(token)}\\b`, "i");
  if (wordRe.test(hayRaw)) return "word";

  for (const word of hay.split(/[^a-z0-9]+/)) {
    if (word.length >= 3 && editDistanceAtMostOne(token, word)) {
      return "word-fuzzy";
    }
  }

  if (hay.includes(token)) return "substring";
  if (token.length > 4 && hay.includes(token.slice(0, -1))) return "substring";
  if (token.endsWith("s") && token.length > 3 && hay.includes(token.slice(0, -1))) {
    return "substring";
  }

  return "none";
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

export function coreTokenMatches(hayRaw: string, token: string): boolean {
  return classifyTokenMatch(hayRaw, token) !== "none";
}

export function modifierConflictPenalty(hay: string, core: string[]): number {
  const querySet = new Set(core);
  let penalty = 0;
  for (const rule of MODIFIER_CONFLICTS) {
    if (!rule.whenTokens.some((t) => querySet.has(t))) continue;
    if (rule.unlessTokens.some((t) => querySet.has(t))) continue;
    if (rule.pattern.test(hay)) penalty += rule.penalty;
  }
  return penalty;
}

export function phraseMatchScore(
  hay: string,
  phrase: string,
  core: string[]
): number {
  if (!phrase || phrase.length < 3) return 0;

  const normalizedPhrase = phrase.replace(/\s+/g, " ").trim();
  const idx = hay.indexOf(normalizedPhrase);
  if (idx < 0) return 0;

  const before = hay.slice(0, idx).trim();
  const lastWord = before.split(/[^a-z0-9]+/).filter(Boolean).pop() ?? "";
  const firstCore = core[0];
  if (firstCore && lastWord) {
    const conflicts = CONFLICTING_WORD_BEFORE[firstCore];
    if (conflicts?.includes(lastWord)) {
      return -280;
    }
  }

  const after = hay[idx + normalizedPhrase.length] ?? " ";
  if (idx === 0 || /^[^a-z0-9]/.test(hay[idx - 1] ?? "")) {
    if (after === "" || /^[\s,;]/.test(after)) return 650;
    if (/[/,]/.test(after)) return 180;
    return 480;
  }

  if (/^[\s,]/.test(after) || after === "") return 420;
  if (/[/,]/.test(after)) return 100;
  return 220;
}

function phraseHasConflictingPrefix(hay: string, matchIndex: number, firstToken: string): boolean {
  const before = hay.slice(0, matchIndex).trim();
  const lastWord = before.split(/[^a-z0-9]+/).filter(Boolean).pop() ?? "";
  const conflicts = CONFLICTING_WORD_BEFORE[firstToken];
  return Boolean(lastWord && conflicts?.includes(lastWord));
}

export function flexibleCorePhraseBonus(hay: string, core: string[]): number {
  if (core.length < 2) return 0;

  const variants: string[] = [];
  if (core.length === 2) {
    const [a, b] = core;
    variants.push(
      `${a} ${b}`,
      `${b} ${a}`,
      `${a}, ${b}`,
      `${b}, ${a}`,
      `${a}-${b}`,
      `${b}-${a}`
    );
  } else {
    variants.push(core.join(" "), core.join(", "));
  }

  let best = 0;
  for (const variant of variants) {
    const idx = hay.indexOf(variant);
    if (idx < 0) continue;
    if (phraseHasConflictingPrefix(hay, idx, core[0])) continue;

    let bonus = 680;
    if (idx === 0) bonus += 200;
    const after = hay[idx + variant.length] ?? "";
    if (after === "" || /^[\s,;]/.test(after)) bonus += 120;
    best = Math.max(best, bonus);
  }

  return best;
}

export function exactProductPhraseBonus(hay: string, core: string[]): number {
  if (core.length < 2) return 0;
  const phrase = core.join(" ");
  let bonus = flexibleCorePhraseBonus(hay, core);

  if (hay === phrase) bonus += 1200;
  if (hay.startsWith(`${phrase},`) || hay.startsWith(`${phrase} `)) bonus += 700;

  return bonus;
}

export function extraNameWordsPenalty(hay: string, core: string[]): number {
  const queryWords = new Set(core);
  const nameWords = hay.split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  let penalty = 0;

  for (const word of nameWords) {
    if (queryWords.has(word)) continue;
    if (COMMON_DESCRIPTOR_WORDS.has(word)) {
      penalty += 12;
      continue;
    }
    if (word.length >= 3) penalty += 55;
  }

  return penalty;
}

export function tokenMatchQualityScore(hayRaw: string, core: string[]): number {
  let score = 0;
  for (const token of core) {
    const kind = classifyTokenMatch(hayRaw, token);
    if (kind === "word") score += 90;
    else if (kind === "word-fuzzy") score += 55;
    else if (kind === "substring") score -= 120;
  }
  return score;
}

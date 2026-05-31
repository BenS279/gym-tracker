/**
 * Shared token rules for SQL filtering and relevance scoring.
 */

/** Words users type that are often absent from official product names (e.g. "bar" vs "Squares"). */
export const OPTIONAL_SEARCH_TOKENS = new Set([
  "bar",
  "bars",
  "snack",
  "snacks",
  "cereal",
  "food",
  "foods",
  "brand",
  "brands",
  "pack",
  "packs",
  "size",
  "large",
  "small",
]);

export function partitionSearchTokens(tokens: string[]): {
  core: string[];
  optional: string[];
} {
  const core: string[] = [];
  const optional: string[] = [];
  for (const t of tokens) {
    if (OPTIONAL_SEARCH_TOKENS.has(t)) optional.push(t);
    else core.push(t);
  }
  if (core.length === 0) {
    return { core: [...tokens], optional: [] };
  }
  return { core, optional };
}

/** Query string sent to Open Food Facts (drops optional filler words). */
export function coreSearchPhrase(tokens: string[]): string {
  const { core } = partitionSearchTokens(tokens);
  return core.join(" ").trim();
}

/**
 * Broad, order-independent SQL matching for food name search.
 * Each token must appear somewhere in the name (not necessarily adjacent).
 */

import { normalizeSearchTokens } from "../services/open-food-facts.js";

export { normalizeSearchTokens };

/** SQL expression: lowercased name with apostrophes removed for fuzzy brand match. */
export function normalizedNameExpr(column: string): string {
  return `REPLACE(REPLACE(LOWER(${column}), '''', ''), '’', '')`;
}

function tokenVariants(token: string): string[] {
  const variants = new Set<string>([token]);
  if (token.length >= 4) variants.add(token.slice(0, -1));
  if (token.endsWith("s") && token.length > 3) variants.add(token.slice(0, -1));
  return [...variants];
}

export interface TokenWhereClause {
  whereSql: string;
  params: string[];
  nextParamIndex: number;
}

/**
 * (tok1 in name) AND (tok2 in name) … — each token may match a fuzzy variant.
 */
export function buildTokenAndWhere(
  column: string,
  tokens: string[],
  startParamIndex = 1
): TokenWhereClause {
  if (tokens.length === 0) {
    return { whereSql: "FALSE", params: [], nextParamIndex: startParamIndex };
  }

  const norm = normalizedNameExpr(column);
  const parts: string[] = [];
  const params: string[] = [];
  let idx = startParamIndex;

  for (const token of tokens) {
    const orParts: string[] = [];
    for (const variant of tokenVariants(token)) {
      params.push(`%${variant}%`);
      orParts.push(`${norm} LIKE $${idx}`);
      idx += 1;
    }
    parts.push(`(${orParts.join(" OR ")})`);
  }

  return {
    whereSql: parts.join(" AND "),
    params,
    nextParamIndex: idx,
  };
}

/** Optional broader fallback: at least half the tokens (for extra candidate rows). */
export function buildTokenOrWhere(
  column: string,
  tokens: string[],
  startParamIndex: number
): TokenWhereClause | null {
  if (tokens.length < 3) return null;

  const norm = normalizedNameExpr(column);
  const parts: string[] = [];
  const params: string[] = [];
  let idx = startParamIndex;

  for (const token of tokens) {
    const variant = tokenVariants(token)[0];
    params.push(`%${variant}%`);
    parts.push(`${norm} LIKE $${idx}`);
    idx += 1;
  }

  const minMatch = Math.max(2, Math.ceil(tokens.length / 2));
  return {
    whereSql: `(${parts.map((p) => `CASE WHEN ${p} THEN 1 ELSE 0 END`).join(" + ")}) >= ${minMatch}`,
    params,
    nextParamIndex: idx,
  };
}

/**
 * Broad, order-independent SQL matching for food name search.
 * Core tokens must all match; optional tokens (e.g. "bar") boost ranking only.
 */

import { partitionSearchTokens } from "./food-search-tokens.js";
import { normalizeSearchTokens } from "../services/open-food-facts.js";

export { normalizeSearchTokens };
export { partitionSearchTokens, OPTIONAL_SEARCH_TOKENS } from "./food-search-tokens.js";

/** SQL expression: lowercased name with apostrophes removed for fuzzy brand match. */
export function normalizedNameExpr(column: string): string {
  return `REPLACE(REPLACE(LOWER(${column}), '''', ''), '’', '')`;
}

function tokenVariants(token: string): string[] {
  const variants = new Set<string>([token]);
  if (token.length >= 4) variants.add(token.slice(0, -1));
  if (token.endsWith("s") && token.length > 3) variants.add(token.slice(0, -1));
  if (token.endsWith("gs") && token.length > 5) {
    variants.add(`${token.slice(0, -1)}g`);
  }
  if (token === "kellogs" || token === "kellog") variants.add("kellogg");
  return [...variants];
}

export interface TokenWhereClause {
  whereSql: string;
  params: string[];
  nextParamIndex: number;
}

function tokenMatchSql(norm: string, token: string, idx: number): { sql: string; params: string[]; nextIdx: number } {
  const orParts: string[] = [];
  const params: string[] = [];
  let i = idx;
  for (const variant of tokenVariants(token)) {
    params.push(`%${variant}%`);
    orParts.push(`${norm} LIKE $${i}`);
    i += 1;
  }
  return { sql: `(${orParts.join(" OR ")})`, params, nextIdx: i };
}

/**
 * All core tokens must appear in the column. Optional tokens are ignored for SQL
 * (so "kellogs squares bar" still finds "... Squares Original" without the word "bar").
 */
export function buildSearchTokenWhere(
  column: string,
  tokens: string[],
  startParamIndex = 1
): TokenWhereClause {
  const { core } = partitionSearchTokens(tokens);
  if (core.length === 0) {
    return { whereSql: "FALSE", params: [], nextParamIndex: startParamIndex };
  }

  const norm = normalizedNameExpr(column);
  const parts: string[] = [];
  const params: string[] = [];
  let idx = startParamIndex;

  for (const token of core) {
    const m = tokenMatchSql(norm, token, idx);
    parts.push(m.sql);
    params.push(...m.params);
    idx = m.nextIdx;
  }

  return {
    whereSql: parts.join(" AND "),
    params,
    nextParamIndex: idx,
  };
}

/** @deprecated Use buildSearchTokenWhere */
export function buildTokenAndWhere(
  column: string,
  tokens: string[],
  startParamIndex = 1
): TokenWhereClause {
  return buildSearchTokenWhere(column, tokens, startParamIndex);
}

/** Broader fallback when core AND returns very few rows (long queries). */
export function buildCoreTokenOrWhere(
  column: string,
  tokens: string[],
  startParamIndex: number
): TokenWhereClause | null {
  const { core } = partitionSearchTokens(tokens);
  if (core.length < 3) return null;

  const norm = normalizedNameExpr(column);
  const caseParts: string[] = [];
  const params: string[] = [];
  let idx = startParamIndex;

  for (const token of core) {
    const m = tokenMatchSql(norm, token, idx);
    caseParts.push(`CASE WHEN ${m.sql} THEN 1 ELSE 0 END`);
    params.push(...m.params);
    idx = m.nextIdx;
  }

  const minMatch = Math.max(2, core.length - 1);
  return {
    whereSql: `(${caseParts.join(" + ")}) >= ${minMatch}`,
    params,
    nextParamIndex: idx,
  };
}

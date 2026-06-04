import { query } from "../db.js";
import { exerciseFromCatalogRow } from "../lib/catalog-exercise.js";
import { catalogVisibilityClause } from "../lib/catalog-visibility.js";
import { exerciseCatalogHasApprovalColumns } from "../lib/db-schema.js";
import { scoreFoodRegisterName } from "../lib/food-search-ranking.js";
import {
  buildCoreTokenOrWhere,
  buildSearchTokenWhere,
  normalizeSearchTokens,
} from "../lib/food-search-sql.js";

export interface ExerciseSearchHit {
  source: "catalog";
  id: number;
  name: string;
  category: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
  matchScore?: number;
}

interface CatalogRow {
  id: number;
  name: string;
  muscle_group: string;
  equipment: string | null;
  default_notes: string | null;
  is_bodyweight: boolean;
  approval_status?: string;
}

export interface ExerciseSearchContext {
  userId: string;
  isAdmin: boolean;
}

function hitCategory(row: CatalogRow): string {
  if (row.approval_status === "pending") return "Pending approval (only you)";
  return row.muscle_group || "Exercise";
}

const CANDIDATE_POOL = 300;

function rowToHit(row: CatalogRow, score: number): ExerciseSearchHit {
  const ex = exerciseFromCatalogRow(row);
  return {
    source: "catalog",
    id: ex.id,
    name: ex.name,
    category: hitCategory(row),
    muscleGroup: ex.muscleGroup,
    equipment: ex.equipment,
    defaultNotes: ex.defaultNotes,
    isBodyweight: ex.isBodyweight,
    matchScore: score,
  };
}

async function visibilitySuffix(
  ctx: ExerciseSearchContext | undefined,
  paramStart: number,
  hasApproval: boolean
): Promise<{ sql: string; params: string[] }> {
  if (!ctx || ctx.isAdmin) return { sql: "", params: [] };
  if (!hasApproval) {
    return {
      sql: ` AND (user_id = $${paramStart} OR user_id IS NULL)`,
      params: [ctx.userId],
    };
  }
  return {
    sql: ` AND ${catalogVisibilityClause("", paramStart)}`,
    params: [ctx.userId],
  };
}

const CATALOG_SELECT_LEGACY = `id, name, muscle_group, equipment, default_notes, is_bodyweight`;
const CATALOG_SELECT_APPROVAL = `${CATALOG_SELECT_LEGACY}, approval_status`;

export async function searchExerciseCatalog(
  searchQuery: string,
  limit = 30,
  ctx?: ExerciseSearchContext
): Promise<ExerciseSearchHit[]> {
  const q = searchQuery.trim();
  if (q.length < 2) return [];

  const tokens = normalizeSearchTokens(q);
  if (tokens.length === 0) return [];

  const phrase = tokens.join(" ");
  const { whereSql, params } = buildSearchTokenWhere("name", tokens);
  const hasApproval = await exerciseCatalogHasApprovalColumns();
  const selectCols = hasApproval ? CATALOG_SELECT_APPROVAL : CATALOG_SELECT_LEGACY;
  const vis = await visibilitySuffix(ctx, params.length + 1, hasApproval);
  const queryParams = [...params, ...vis.params];

  const res = await query<CatalogRow>(
    `SELECT ${selectCols}
     FROM exercise_catalog
     WHERE ${whereSql}${vis.sql}
     ORDER BY LENGTH(name) ASC
     LIMIT ${CANDIDATE_POOL}`,
    queryParams
  );

  let rows = res.rows;
  if (rows.length < 15) {
    const relaxed = buildCoreTokenOrWhere("name", tokens, params.length + 1);
    if (relaxed) {
      const relaxedBase = [...params, ...relaxed.params];
      const relaxedVis = await visibilitySuffix(ctx, relaxedBase.length + 1, hasApproval);
      const relaxedRes = await query<CatalogRow>(
        `SELECT ${selectCols}
         FROM exercise_catalog
         WHERE ${relaxed.whereSql}${relaxedVis.sql}
         ORDER BY LENGTH(name) ASC
         LIMIT ${CANDIDATE_POOL}`,
        [...relaxedBase, ...relaxedVis.params]
      );
      const seen = new Set(rows.map((r) => r.id));
      for (const row of relaxedRes.rows) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          rows.push(row);
        }
      }
    }
  }

  const scored = rows
    .map((row) => ({
      row,
      score: scoreFoodRegisterName(row.name, tokens, phrase),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.row.name.length - b.row.name.length);

  const results: ExerciseSearchHit[] = [];
  for (const entry of scored) {
    results.push(rowToHit(entry.row, entry.score));
    if (results.length >= limit) break;
  }

  return results;
}

import { apiFetch } from "../api/client";
import type { Exercise } from "./workout";

export type ExerciseSearchSource = "catalog";

export interface ExerciseSearchHit {
  source: ExerciseSearchSource;
  id: number;
  name: string;
  category: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
  matchScore?: number;
}

export function isCatalogExerciseHit(
  hit: ExerciseSearchHit
): hit is ExerciseSearchHit & { id: number } {
  return hit.source === "catalog" && Number(hit.id) > 0;
}

export function hitKey(hit: ExerciseSearchHit): string {
  return `c-${hit.id}`;
}

export function hitToExercise(hit: ExerciseSearchHit): Exercise {
  return {
    id: hit.id,
    name: hit.name,
    muscleGroup: hit.muscleGroup,
    equipment: hit.equipment,
    defaultNotes: hit.defaultNotes,
    isBodyweight: hit.isBodyweight,
  };
}

export function apiExerciseFromResponse(raw: unknown): Exercise | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = Number(row.id);
  const name = String(row.name ?? "").trim();
  if (!Number.isFinite(id) || id <= 0 || !name) return null;
  return {
    id,
    name,
    muscleGroup: String(row.muscleGroup ?? "other"),
    equipment: row.equipment != null ? String(row.equipment) : null,
    defaultNotes: row.defaultNotes != null ? String(row.defaultNotes) : null,
    isBodyweight: row.isBodyweight === true,
  };
}

export function formatExerciseMeta(exercise: ExerciseSearchHit | Exercise): string {
  const parts = [exercise.muscleGroup];
  if (exercise.equipment) parts.push(exercise.equipment);
  if (exercise.isBodyweight) parts.push("bodyweight");
  return parts.join(" · ");
}

let searchAbort: AbortController | null = null;

export async function searchExercises(q: string): Promise<{
  results: ExerciseSearchHit[];
  stage: "catalog" | "none";
}> {
  const trimmed = q.trim();
  if (trimmed.length < 2) {
    return { results: [], stage: "none" };
  }

  searchAbort?.abort();
  searchAbort = new AbortController();

  const enc = encodeURIComponent(trimmed);
  const data = await apiFetch<{ results: ExerciseSearchHit[]; stage?: "catalog" | "none" }>(
    `/exercises.php/search?q=${enc}`,
    { signal: searchAbort.signal }
  );

  const results = Array.isArray(data.results) ? data.results : [];
  return { results, stage: data.stage ?? (results.length ? "catalog" : "none") };
}

export async function submitExerciseForApproval(body: {
  name: string;
  muscleGroup: string;
  equipment?: string | null;
  defaultNotes?: string | null;
  isBodyweight?: boolean;
}): Promise<{ message?: string; exercise?: Exercise }> {
  const data = await apiFetch<{ message?: string; exercise?: unknown }>(
    "/exercises.php/submit",
    { method: "POST", body }
  );
  return {
    message: data.message,
    exercise: apiExerciseFromResponse(data.exercise) ?? undefined,
  };
}

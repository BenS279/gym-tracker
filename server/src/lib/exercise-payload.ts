export const MUSCLE_GROUPS = [
  "chest",
  "back",
  "shoulders",
  "legs",
  "arms",
  "core",
  "full body",
  "other",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export function normalizeMuscleGroup(value: unknown): MuscleGroup {
  const v = String(value ?? "other").trim().toLowerCase();
  return MUSCLE_GROUPS.includes(v as MuscleGroup) ? (v as MuscleGroup) : "other";
}

export interface ExercisePayload {
  id?: number;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
}

export function sanitizeExercisePayload(
  body: Record<string, unknown>,
  requireId = false
): ExercisePayload {
  const id = body.id != null ? Math.trunc(Number(body.id)) : undefined;
  if (requireId && (!id || id <= 0)) {
    throw new Error("Valid exercise id is required.");
  }
  const name = String(body.name ?? "").trim();
  if (!name) throw new Error("Exercise name is required.");
  return {
    id,
    name: name.slice(0, 120),
    muscleGroup: normalizeMuscleGroup(body.muscleGroup ?? body.muscle_group),
    equipment:
      body.equipment != null && String(body.equipment).trim()
        ? String(body.equipment).trim().slice(0, 64)
        : null,
    defaultNotes:
      body.defaultNotes != null || body.default_notes != null
        ? String(body.defaultNotes ?? body.default_notes).slice(0, 500)
        : null,
    isBodyweight: body.isBodyweight === true || body.is_bodyweight === true,
  };
}

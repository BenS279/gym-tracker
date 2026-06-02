export interface CatalogExerciseShape {
  id: number;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
  approvalStatus?: string;
}

export interface ExerciseCatalogRowLike {
  id: number;
  name: string;
  muscle_group?: string;
  muscleGroup?: string;
  equipment?: string | null;
  default_notes?: string | null;
  defaultNotes?: string | null;
  is_bodyweight?: boolean;
  isBodyweight?: boolean;
  approval_status?: string;
  approvalStatus?: string;
}

export function exerciseFromCatalogRow(row: ExerciseCatalogRowLike): CatalogExerciseShape {
  return {
    id: row.id,
    name: row.name,
    muscleGroup: String(row.muscleGroup ?? row.muscle_group ?? "other"),
    equipment: row.equipment != null ? String(row.equipment) : null,
    defaultNotes:
      row.defaultNotes != null
        ? String(row.defaultNotes)
        : row.default_notes != null
          ? String(row.default_notes)
          : null,
    isBodyweight: Boolean(row.isBodyweight ?? row.is_bodyweight),
    approvalStatus: row.approvalStatus ?? row.approval_status,
  };
}

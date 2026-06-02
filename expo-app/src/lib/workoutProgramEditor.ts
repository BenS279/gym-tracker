import type { DayType, Exercise } from "../lib/workout";

export type EditorExercise = {
  exerciseId: number;
  exerciseName: string;
  restSeconds: number;
  notesTemplate: string;
  sets: Array<{ setNumber: number; repMin: number; repMax: number }>;
};

export type EditorDay = {
  clientKey: string;
  name: string;
  dayType: DayType;
  exercises: EditorExercise[];
};

export function newEditorDay(sortOrder: number, dayType: DayType = "workout"): EditorDay {
  return {
    clientKey: `d-${Date.now()}-${sortOrder}`,
    name: dayType === "rest" ? "Rest day" : `Day ${sortOrder + 1}`,
    dayType,
    exercises: [],
  };
}

export function exerciseRowFromPick(exercise: Exercise): EditorExercise {
  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    restSeconds: 90,
    notesTemplate: exercise.defaultNotes ?? "",
    sets: [
      { setNumber: 1, repMin: 8, repMax: 12 },
      { setNumber: 2, repMin: 8, repMax: 12 },
    ],
  };
}

export function repRangeLabel(ex: EditorExercise): string {
  const first = ex.sets[0];
  if (!first) return "—";
  const last = ex.sets[ex.sets.length - 1];
  const repMin = first.repMin;
  const repMax = last?.repMax ?? first.repMax;
  return repMin === repMax ? `${repMin}` : `${repMin}–${repMax}`;
}

export function editorDayToSavePayload(day: EditorDay, sortOrder: number) {
  return {
    name: day.name.trim() || (day.dayType === "rest" ? "Rest day" : `Day ${sortOrder + 1}`),
    dayType: day.dayType,
    sortOrder,
    exercises:
      day.dayType === "rest"
        ? []
        : day.exercises
            .filter((ex) => ex.exerciseId > 0)
            .map((ex, ei) => ({
              exerciseId: ex.exerciseId,
              restSeconds: ex.restSeconds,
              sortOrder: ei,
              notesTemplate: ex.notesTemplate || null,
              sets: ex.sets.length ? ex.sets : [{ setNumber: 1, repMin: 8, repMax: 12 }],
            })),
  };
}

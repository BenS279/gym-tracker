import type { DayType, ProgramDayDetail, ProgramDayExercise } from "../types/workout";

export type EditorExercise = {
  exerciseId: number;
  exerciseName: string;
  restSeconds: number;
  notesTemplate: string;
  repRangeText: string;
  sets: Array<{ setNumber: number; repMin: number; repMax: number }>;
};

export type EditorDay = {
  clientKey: string;
  name: string;
  dayType: DayType;
  exercises: EditorExercise[];
};

export function displayRepRangeText(ex: EditorExercise): string {
  return ex.repRangeText?.trim() || repRangeTextFromSets(ex.sets);
}

export function exerciseRowFromPick(exercise: {
  id: number;
  name: string;
  defaultNotes?: string | null;
}): EditorExercise {
  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    restSeconds: 90,
    notesTemplate: exercise.defaultNotes ?? "",
    repRangeText: "8-12",
    sets: [
      { setNumber: 1, repMin: 8, repMax: 12 },
      { setNumber: 2, repMin: 8, repMax: 12 },
    ],
  };
}

export function newEditorDay(sortOrder: number, dayType: DayType = "workout"): EditorDay {
  return {
    clientKey: `d-${Date.now()}-${sortOrder}`,
    name: dayType === "rest" ? "Rest day" : `Day ${sortOrder + 1}`,
    dayType,
    exercises: [],
  };
}

export function moveEditorDay(
  days: EditorDay[],
  clientKey: string,
  direction: -1 | 1
): EditorDay[] {
  const index = days.findIndex((d) => d.clientKey === clientKey);
  if (index < 0) return days;
  const target = index + direction;
  if (target < 0 || target >= days.length) return days;
  const next = [...days];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item!);
  return next;
}

export function moveEditorExercise(
  exercises: EditorExercise[],
  index: number,
  direction: -1 | 1
): EditorExercise[] {
  const target = index + direction;
  if (index < 0 || index >= exercises.length || target < 0 || target >= exercises.length) {
    return exercises;
  }
  const next = [...exercises];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item!);
  return next;
}

export function repRangeTextFromSets(sets: Array<{ repMin: number; repMax: number }>): string {
  if (!sets.length) return "8-12";
  const groups: string[] = [];
  let i = 0;
  while (i < sets.length) {
    const { repMin, repMax } = sets[i]!;
    let j = i + 1;
    while (j < sets.length && sets[j]!.repMin === repMin && sets[j]!.repMax === repMax) {
      j++;
    }
    groups.push(repMin === repMax ? `${repMin}` : `${repMin}-${repMax}`);
    i = j;
  }
  return groups.join(" / ");
}

export function parseRepRangeText(
  raw: string,
  setCount: number
): Array<{ repMin: number; repMax: number }> {
  const segments = raw
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0) return [{ repMin: 8, repMax: 12 }];
  const ranges = segments.map((seg) => {
    const parts = seg.split(/[-–]/).map((x) => Math.trunc(Number(x.trim())));
    const repMin = parts[0] && Number.isFinite(parts[0]) && parts[0] > 0 ? parts[0] : 8;
    const repMax =
      parts[1] && Number.isFinite(parts[1]) && parts[1] > 0
        ? Math.max(repMin, parts[1])
        : repMin;
    return { repMin, repMax };
  });
  const count = Math.max(1, setCount);
  return Array.from({ length: count }, (_, i) => {
    const rangeIndex =
      ranges.length === 1
        ? 0
        : Math.min(ranges.length - 1, Math.floor((i * ranges.length) / count));
    return ranges[rangeIndex]!;
  });
}

export function editorExerciseFromApi(ex: ProgramDayExercise): EditorExercise {
  return {
    exerciseId: ex.exerciseId,
    exerciseName: ex.exerciseName,
    restSeconds: ex.restSeconds,
    notesTemplate: ex.notesTemplate ?? "",
    repRangeText: repRangeTextFromSets(ex.sets),
    sets: ex.sets.length
      ? ex.sets.map((s) => ({
          setNumber: s.setNumber,
          repMin: s.repMin,
          repMax: s.repMax,
        }))
      : [{ setNumber: 1, repMin: 8, repMax: 12 }],
  };
}

export function editorDayFromDetail(day: ProgramDayDetail, index: number): EditorDay {
  return {
    clientKey: `d-${day.id}-${index}`,
    name: day.name,
    dayType: day.dayType,
    exercises:
      day.dayType === "rest" ? [] : day.exercises.map((ex) => editorExerciseFromApi(ex)),
  };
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
            .map((ex, ei) => {
              const setCount = ex.sets.length || 2;
              const ranges = parseRepRangeText(ex.repRangeText, setCount);
              const sets = ranges.map((r, si) => ({
                setNumber: si + 1,
                repMin: r.repMin,
                repMax: r.repMax,
              }));
              return {
                exerciseId: ex.exerciseId,
                restSeconds: ex.restSeconds,
                sortOrder: ei,
                notesTemplate: ex.notesTemplate || null,
                sets,
              };
            }),
  };
}

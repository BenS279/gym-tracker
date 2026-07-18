export type DayType = "workout" | "rest";

export type WorkoutProgramSummary = {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
  dayCount: number;
};

export type ProgramDaySummary = {
  id: number;
  name: string;
  dayType: DayType;
  sortOrder: number;
};

export type PrescribedSet = {
  id?: number;
  setNumber: number;
  repMin: number;
  repMax: number;
};

export type ProgramDayExercise = {
  id?: number;
  exerciseId: number;
  exerciseName: string;
  muscleGroup: string;
  restSeconds: number;
  sortOrder: number;
  notesTemplate: string | null;
  repRangeText?: string | null;
  sets: PrescribedSet[];
};

export type ProgramDayDetail = ProgramDaySummary & {
  exercises: ProgramDayExercise[];
};

export type ExerciseSearchResult = {
  id: number;
  name: string;
  muscleGroup: string;
  equipment: string | null;
};

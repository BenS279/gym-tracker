export interface DailyLogEntry {
  date: string;
  weightKg: number | null;
  steps: number | null;
  cardioCalories: number | null;
  trainedToday: boolean | null;
  offplanMeal: string | null;
  dailyEnergy: number | null;
  notes: string | null;
  submittedAt: string | null;
  customFieldsJson?: unknown;
}

export interface CoachCheckInSubmission extends DailyLogEntry {
  clientId: string;
  displayName: string;
}

import type { DailyLogEntry } from "./dailyFormConfig";
import type { ClientAppModuleKey, CoachClientAppConfig } from "./clientAppConfig";
import {
  loadPlanMealsForTarget,
  normalizeDailyLogFromApi,
  targetPlanFromCheckIn,
} from "./dailyNutritionLog";
import { dailyTotalsFromMeals, formatCaloriesDisplay, type IngredientCatalogItem } from "./mealMacros";
import type { MealPlanDay } from "./mealPlanDay";
import { fetchCompletedSessions, type CompletedSessionSummary } from "./workout";
import { countsForStreak } from "./homeStreak";
import {
  bodyweightUnitLabel,
  kgToBodyweightDisplay,
  type BodyweightUnit,
} from "./units";
import { formatWaterLiters, getWaterLiters } from "./waterIntakeStorage";

export interface SourcedHabitRow {
  key: string;
  label: string;
  cells: string[];
  average: string;
}

const MIN_WEIGHT_KG = 25;
const MAX_WEIGHT_KG = 400;

export function isClientModuleEnabled(
  config: Pick<CoachClientAppConfig, "modules"> | null | undefined,
  key: ClientAppModuleKey
): boolean {
  const mod = config?.modules?.find((m) => m.key === key);
  if (!mod) return true;
  return mod.enabled !== false;
}

function average(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function workoutDatesInWeek(
  sessions: CompletedSessionSummary[],
  weekDates: string[]
): Set<string> {
  const weekSet = new Set(weekDates);
  const dates = new Set<string>();
  for (const session of sessions) {
    if (!session.completedAt) continue;
    const iso = String(session.completedAt).slice(0, 10);
    if (weekSet.has(iso)) dates.add(iso);
  }
  return dates;
}

function weightKg(entry: DailyLogEntry | null | undefined): number | null {
  if (entry?.weightKg == null || entry.weightKg === "") return null;
  const kg = Number(entry.weightKg);
  if (!Number.isFinite(kg) || kg < MIN_WEIGHT_KG || kg > MAX_WEIGHT_KG) return null;
  return kg;
}

function cardioCalories(entry: DailyLogEntry | null | undefined): number | null {
  if (entry?.cardioCalories == null || entry.cardioCalories === "") return null;
  const value = Number(entry.cardioCalories);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

function formatWeightCell(kg: number, unit: BodyweightUnit): string {
  const display = kgToBodyweightDisplay(kg, unit);
  return display == null ? "" : String(display);
}

function formatWeightAverage(values: number[], unit: BodyweightUnit): string {
  const avg = average(values);
  if (avg == null) return "";
  const display = kgToBodyweightDisplay(avg, unit);
  if (display == null) return "";
  return `${display.toFixed(1)} ${bodyweightUnitLabel(unit)}`;
}

function formatCardioCell(value: number): string {
  return String(Math.round(value));
}

function formatCardioAverage(values: number[]): string {
  const avg = average(values);
  if (avg == null) return "";
  return `${Math.round(avg)} kcal`;
}

function formatCaloriesAverage(values: number[]): string {
  const avg = average(values);
  if (avg == null) return "";
  return `${Math.round(avg)} kcal`;
}

function dailyCaloriesFromNutritionEntry(
  entry: { meals?: unknown } | null | undefined,
  catalog: IngredientCatalogItem[]
): number | null {
  if (!entry?.meals) return null;
  const meals = normalizeDailyLogFromApi(entry.meals);
  const calories = Math.round(dailyTotalsFromMeals(meals, catalog).calories);
  return calories > 0 ? calories : null;
}

interface NutritionPlanTargets {
  training: number;
  rest: number;
}

async function loadNutritionPlanTargets(
  catalog: IngredientCatalogItem[],
  fetchJson: (path: string) => Promise<{ meals: unknown }>
): Promise<NutritionPlanTargets | null> {
  const [trainingMeals, restMeals] = await Promise.all([
    loadPlanMealsForTarget("training", catalog, fetchJson),
    loadPlanMealsForTarget("rest", catalog, fetchJson),
  ]);
  const training = Math.round(dailyTotalsFromMeals(trainingMeals, catalog).calories);
  const rest = Math.round(dailyTotalsFromMeals(restMeals, catalog).calories);
  if (training <= 0 && rest <= 0) return null;
  return { training, rest };
}

function planTargetCalories(
  plan: MealPlanDay,
  targets: NutritionPlanTargets | null
): number | null {
  if (!targets) return null;
  const calories = plan === "rest" ? targets.rest : targets.training;
  return calories > 0 ? calories : null;
}

function dailyCaloriesForDate(params: {
  date: string;
  trackerEnabled: boolean;
  nutritionPlansEnabled: boolean;
  nutritionByDate: Record<string, { meals?: unknown }>;
  entriesByDate: Record<string, DailyLogEntry>;
  catalog: IngredientCatalogItem[];
  planTargets: NutritionPlanTargets | null;
}): number | null {
  const {
    date,
    trackerEnabled,
    nutritionPlansEnabled,
    nutritionByDate,
    entriesByDate,
    catalog,
    planTargets,
  } = params;

  if (!countsForStreak(entriesByDate[date])) {
    return null;
  }

  if (trackerEnabled) {
    const tracked = dailyCaloriesFromNutritionEntry(nutritionByDate[date], catalog);
    if (tracked != null) return tracked;
  }

  if (nutritionPlansEnabled) {
    const plan = targetPlanFromCheckIn(entriesByDate[date]?.trainedToday);
    return planTargetCalories(plan, planTargets);
  }

  return null;
}

export async function buildDailyCaloriesHabitRow(params: {
  weekDates: string[];
  entriesByDate: Record<string, DailyLogEntry>;
  nutritionByDate: Record<string, { meals?: unknown }>;
  catalog: IngredientCatalogItem[];
  config: Pick<CoachClientAppConfig, "modules"> | null | undefined;
  fetchJson: (path: string) => Promise<{ meals: unknown }>;
}): Promise<SourcedHabitRow | null> {
  const { weekDates, entriesByDate, nutritionByDate, catalog, config, fetchJson } = params;
  const trackerEnabled = isClientModuleEnabled(config, "daily_calorie_tracker");
  const nutritionPlansEnabled = isClientModuleEnabled(config, "nutrition_plans");

  if (!trackerEnabled && !nutritionPlansEnabled) {
    return null;
  }

  const planTargets = nutritionPlansEnabled
    ? await loadNutritionPlanTargets(catalog, fetchJson)
    : null;

  const calorieValues = weekDates.map((date) =>
    dailyCaloriesForDate({
      date,
      trackerEnabled,
      nutritionPlansEnabled,
      nutritionByDate,
      entriesByDate,
      catalog,
      planTargets,
    })
  );

  const filled = calorieValues.filter((value): value is number => value != null);
  if (filled.length === 0) {
    return null;
  }

  return {
    key: "daily_calories",
    label: "Daily calories",
    cells: calorieValues.map((value) => (value != null ? formatCaloriesDisplay(value) : "")),
    average: formatCaloriesAverage(filled),
  };
}

function formatWaterAverage(values: number[]): string {
  const avg = average(values);
  if (avg == null) return "";
  return `${formatWaterLiters(avg)}L`;
}

function formatWorkoutAverage(workoutDays: number, totalDays: number): string {
  if (workoutDays <= 0) return "0 days";
  if (workoutDays === totalDays) return `${workoutDays} days`;
  return `${workoutDays}/${totalDays} days`;
}

export async function buildSourcedWeeklyHabits(params: {
  weekDates: string[];
  entriesByDate: Record<string, DailyLogEntry>;
  nutritionByDate: Record<string, { meals?: unknown }>;
  catalog: IngredientCatalogItem[];
  sessions: CompletedSessionSummary[];
  bodyweightUnit: BodyweightUnit;
  config: Pick<CoachClientAppConfig, "modules"> | null | undefined;
  fetchJson: (path: string) => Promise<{ meals: unknown }>;
}): Promise<SourcedHabitRow[]> {
  const {
    weekDates,
    entriesByDate,
    nutritionByDate,
    catalog,
    sessions,
    bodyweightUnit,
    config,
    fetchJson,
  } = params;
  const workoutDays = workoutDatesInWeek(sessions, weekDates);
  const waterByDate = await Promise.all(
    weekDates.map(async (date) => ({ date, liters: await getWaterLiters(date) }))
  );
  const waterMap = Object.fromEntries(waterByDate.map((row) => [row.date, row.liters]));

  const rows: SourcedHabitRow[] = [];

  if (isClientModuleEnabled(config, "workout_programs")) {
    const cells = weekDates.map((date) => (workoutDays.has(date) ? "Yes" : ""));
    rows.push({
      key: "workout",
      label: "Workout",
      cells,
      average: formatWorkoutAverage(workoutDays.size, weekDates.length),
    });
  }

  if (isClientModuleEnabled(config, "cardio_steps")) {
    const cardioValues = weekDates.map((date) => cardioCalories(entriesByDate[date]));
    rows.push({
      key: "cardio",
      label: "Cardio",
      cells: cardioValues.map((value) => (value != null ? formatCardioCell(value) : "")),
      average: formatCardioAverage(
        cardioValues.filter((value): value is number => value != null)
      ),
    });
  }

  const dailyCaloriesRow = await buildDailyCaloriesHabitRow({
    weekDates,
    entriesByDate,
    nutritionByDate,
    catalog,
    config,
    fetchJson,
  });
  if (dailyCaloriesRow) {
    rows.push(dailyCaloriesRow);
  }

  if (isClientModuleEnabled(config, "weigh_ins")) {
    const weightValues = weekDates.map((date) => weightKg(entriesByDate[date]));
    rows.push({
      key: "weight",
      label: `Weight (${bodyweightUnitLabel(bodyweightUnit)})`,
      cells: weightValues.map((value) => (value != null ? formatWeightCell(value, bodyweightUnit) : "")),
      average: formatWeightAverage(
        weightValues.filter((value): value is number => value != null),
        bodyweightUnit
      ),
    });
  }

  if (isClientModuleEnabled(config, "daily_water_intake")) {
    const waterValues = weekDates.map((date) => {
      const liters = waterMap[date] ?? 0;
      return liters > 0 ? liters : null;
    });
    rows.push({
      key: "water",
      label: "Water",
      cells: waterValues.map((value) => (value != null ? `${formatWaterLiters(value)}L` : "")),
      average: formatWaterAverage(waterValues.filter((value): value is number => value != null)),
    });
  }

  return rows;
}

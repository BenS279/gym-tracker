import type { DailyLogEntry } from "../types/dailyLog";
import type { CoachClient } from "../types/coach";
import type { CardioTargets } from "./cardioTargets";
import {
  PHASE_FAT,
  PHASE_GAIN,
  buildWeekList,
  type Roadmap,
  type RoadmapPhase,
} from "./roadmap/coachingRoadmap";
import { addDays, mondayOfWeek, parseISO, toISO } from "./roadmap/dates";
import { resolvePlanChangesWeekStart } from "./roadmap/planChangesWeek";
import { dailyTotalsFromMeals, type IngredientCatalogItem } from "./nutrition/mealMacros";
import { normalizeMealsFromApi } from "./nutrition/normalizeMeals";

export type CoachingStatus = "on_track" | "needs_attention" | "off_track" | "insufficient_data";

export type CoachingSignalCategory =
  | "weight"
  | "nutrition"
  | "cardio"
  | "steps"
  | "adherence";

export interface CoachingSignal {
  category: CoachingSignalCategory;
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
}

export interface CoachingGuidance {
  status: CoachingStatus;
  statusLabel: string;
  statusSummary: string;
  phase: RoadmapPhase | null;
  phaseLabel: string;
  weeklyWeightChangeKg: number | null;
  weeklyWeightLabel: string;
  signals: CoachingSignal[];
  nextSteps: string[];
  dataNotes: string[];
}

export interface DailyNutritionLogEntry {
  date: string;
  meals?: unknown;
  targetPlan?: string;
}

const MIN_WEIGHT_KG = 25;
const MAX_WEIGHT_KG = 400;

const CUT_SLOW_KG = -0.12;
const CUT_FAST_KG = -1.0;
const BULK_SLOW_KG = 0.05;
const BULK_FAST_KG = 0.55;

function isPlausibleWeightKg(val: unknown): boolean {
  const n = Number(val);
  return Number.isFinite(n) && n >= MIN_WEIGHT_KG && n <= MAX_WEIGHT_KG;
}

function lastNDates(n: number, endIso: string): string[] {
  const end = parseISO(endIso);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push(toISO(addDays(end, -i)));
  }
  return out;
}

function weekStartForDate(roadmapStartDate: string, dateIso: string): string {
  const start = mondayOfWeek(parseISO(roadmapStartDate));
  const target = parseISO(dateIso);
  const diffMs = target.getTime() - start.getTime();
  const weekIndex = Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000));
  return toISO(addDays(start, Math.max(0, weekIndex) * 7));
}

function averageWeight(entries: DailyLogEntry[], dates: string[]): number | null {
  const vals = dates
    .map((d) => entries.find((e) => e.date === d)?.weightKg)
    .filter((w): w is number => w != null && isPlausibleWeightKg(w));
  if (!vals.length) return null;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function weeklyWeightChangeKg(entries: DailyLogEntry[], todayIso: string): number | null {
  const thisWeekDates = lastNDates(7, todayIso);
  const prevWeekEnd = toISO(addDays(parseISO(todayIso), -7));
  const prevWeekDates = lastNDates(7, prevWeekEnd);
  const current = averageWeight(entries, thisWeekDates);
  const previous = averageWeight(entries, prevWeekDates);
  if (current == null || previous == null) return null;
  return current - previous;
}

function formatWeightDeltaKg(deltaKg: number): string {
  const abs = Math.abs(deltaKg);
  if (abs < 0.05) return "Flat this week";
  const dir = deltaKg < 0 ? "Down" : "Up";
  return `${dir} ${abs.toFixed(2)} kg this week`;
}

function plannedWeeklyCalories(roadmap: Roadmap, weekStart: string): number | null {
  const saved = roadmap.weeks[weekStart];
  const weeks = buildWeekList(roadmap);
  const built = weeks.find((w) => w.weekStart === weekStart);
  const snap = saved?.mealSnapshot ?? built?.mealSnapshot;
  if (!snap?.training?.calories) return null;
  const trainingDays = saved?.trainingDays ?? built?.trainingDays ?? 5;
  const restDays = 7 - trainingDays;
  const training = Math.round(Number(snap.training.calories));
  const rest = snap.rest?.calories ? Math.round(Number(snap.rest.calories)) : training;
  return training * trainingDays + rest * restDays;
}

function caloriesFromNutritionEntry(
  entry: DailyNutritionLogEntry | undefined,
  catalog: IngredientCatalogItem[]
): number | null {
  if (!entry?.meals) return null;
  const meals = normalizeMealsFromApi(entry.meals, catalog, () => []);
  const total = Math.round(dailyTotalsFromMeals(meals, catalog).calories);
  return total > 0 ? total : null;
}

function averageLoggedCalories(
  nutritionByDate: Record<string, DailyNutritionLogEntry>,
  dates: string[],
  catalog: IngredientCatalogItem[]
): number | null {
  const vals = dates
    .map((d) => caloriesFromNutritionEntry(nutritionByDate[d], catalog))
    .filter((v): v is number => v != null);
  if (!vals.length) return null;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function sumCardioLogged(entries: DailyLogEntry[], dates: string[]): number {
  return dates.reduce((sum, d) => {
    const entry = entries.find((e) => e.date === d);
    const val = entry?.cardioCalories;
    if (val == null || !Number.isFinite(val) || val <= 0) return sum;
    return sum + val;
  }, 0);
}

function averageSteps(entries: DailyLogEntry[], dates: string[]): number | null {
  const vals = dates
    .map((d) => entries.find((e) => e.date === d)?.steps)
    .filter((s): s is number => s != null && Number.isFinite(s) && s > 0);
  if (!vals.length) return null;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function countOffplanMeals(entries: DailyLogEntry[], dates: string[]): number {
  return dates.filter((d) => {
    const meal = entries.find((e) => e.date === d)?.offplanMeal;
    return meal != null && String(meal).trim() !== "";
  }).length;
}

function resolvePhase(roadmap: Roadmap | null, weekStart: string): RoadmapPhase {
  if (!roadmap) return PHASE_FAT;
  const saved = roadmap.weeks[weekStart];
  if (saved?.phase === PHASE_GAIN) return PHASE_GAIN;
  if (saved?.phase === PHASE_FAT) return PHASE_FAT;
  const built = buildWeekList(roadmap).find((w) => w.weekStart === weekStart);
  return built?.phase ?? PHASE_FAT;
}

function resolveCardioTargets(
  roadmap: Roadmap | null,
  weekStart: string,
  liveTargets: CardioTargets | null
): CardioTargets | null {
  const snap = roadmap?.weeks[weekStart]?.targetsSnapshot;
  if (snap) {
    return {
      stepsTarget: Number(snap.stepsTarget),
      cardioCalories: Number(snap.cardioCalories),
      cardioSessions: Number(snap.cardioSessions),
    };
  }
  return liveTargets;
}

function daysSinceCheckIn(lastCheckInDate: string | null, todayIso: string): number | null {
  if (!lastCheckInDate) return null;
  const start = parseISO(lastCheckInDate);
  const end = parseISO(todayIso);
  return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}

function pushUnique(steps: string[], step: string) {
  if (!steps.includes(step)) steps.push(step);
}

export function computeClientCoachingGuidance(input: {
  client: CoachClient;
  todayIso: string;
  dailyEntries: DailyLogEntry[];
  cardioTargets: CardioTargets | null;
  roadmap: Roadmap | null;
  nutritionEntries: DailyNutritionLogEntry[];
  catalog: IngredientCatalogItem[];
}): CoachingGuidance {
  const { client, todayIso, dailyEntries, cardioTargets, roadmap, nutritionEntries, catalog } =
    input;

  const last7 = lastNDates(7, todayIso);
  const roadmapStart = roadmap?.startDate ?? weekStartForDate(toISO(mondayOfWeek(new Date())), todayIso);
  const currentWeekStart = weekStartForDate(roadmapStart, todayIso);
  const planWeekStart = roadmap
    ? resolvePlanChangesWeekStart(
        roadmap.startDate,
        todayIso,
        roadmap.planChangesApplyTo === "next_week" ? "next_week" : "current_week"
      )
    : currentWeekStart;

  const phase = roadmap ? resolvePhase(roadmap, currentWeekStart) : null;
  const phaseLabel = phase === PHASE_GAIN ? "Muscle gain (bulk)" : "Fat loss (cut)";

  const nutritionByDate: Record<string, DailyNutritionLogEntry> = {};
  for (const entry of nutritionEntries) {
    if (entry.date) nutritionByDate[entry.date] = entry;
  }

  const weightDelta = weeklyWeightChangeKg(dailyEntries, todayIso);
  const weeklyWeightLabel =
    weightDelta == null ? "Not enough weigh-ins for a weekly trend" : formatWeightDeltaKg(weightDelta);

  const signals: CoachingSignal[] = [];
  const nextSteps: string[] = [];
  const dataNotes: string[] = [];

  const weighInsThisWeek = last7.filter((d) => {
    const w = dailyEntries.find((e) => e.date === d)?.weightKg;
    return w != null && isPlausibleWeightKg(w);
  }).length;
  const weighInsPrevWeek = lastNDates(7, toISO(addDays(parseISO(todayIso), -7))).filter((d) => {
    const w = dailyEntries.find((e) => e.date === d)?.weightKg;
    return w != null && isPlausibleWeightKg(w);
  }).length;

  if (weighInsThisWeek < 3 || weighInsPrevWeek < 3) {
    dataNotes.push("Need at least 3 weigh-ins in each of the last two weeks for a reliable trend.");
  }

  const targets = resolveCardioTargets(roadmap, planWeekStart, cardioTargets);
  const weeklyCardioTarget =
    targets && targets.cardioCalories > 0 && targets.cardioSessions > 0
      ? targets.cardioCalories * targets.cardioSessions
      : null;
  const loggedCardio = sumCardioLogged(dailyEntries, last7);
  const cardioPct =
    weeklyCardioTarget && weeklyCardioTarget > 0
      ? Math.round((loggedCardio / weeklyCardioTarget) * 100)
      : null;

  const avgSteps = averageSteps(dailyEntries, last7);
  const stepsPct =
    targets && targets.stepsTarget > 0 && avgSteps != null
      ? Math.round((avgSteps / targets.stepsTarget) * 100)
      : null;

  const plannedWeeklyCals = roadmap ? plannedWeeklyCalories(roadmap, planWeekStart) : null;
  const avgDailyLoggedCals = averageLoggedCalories(nutritionByDate, last7, catalog);
  const offplanCount = countOffplanMeals(dailyEntries, last7);

  if (client.adherencePercent < 70) {
    signals.push({
      category: "adherence",
      severity: "critical",
      title: "Low daily check-in adherence",
      detail: `${client.displayName} submitted ${client.adherencePercent}% of daily check-ins in the last 7 days.`,
    });
    pushUnique(nextSteps, "Follow up on daily check-ins — trends are unreliable without consistent logging.");
  }

  const daysSince = daysSinceCheckIn(client.lastCheckInDate, todayIso);
  if (daysSince != null && daysSince >= 2) {
    signals.push({
      category: "adherence",
      severity: daysSince >= 4 ? "warning" : "info",
      title: "Stale check-in data",
      detail: `Last submitted check-in was ${daysSince} day${daysSince === 1 ? "" : "s"} ago.`,
    });
  }

  if (weightDelta != null && phase) {
    if (phase === PHASE_FAT) {
      if (weightDelta > CUT_SLOW_KG) {
        const severity = weightDelta >= 0 ? "critical" : "warning";
        signals.push({
          category: "weight",
          severity,
          title: "Fat loss is slower than target",
          detail: weeklyWeightLabel + (weightDelta >= 0 ? " — weight is flat or rising during a cut." : "."),
        });
        if (cardioPct != null && cardioPct < 85) {
          pushUnique(nextSteps, "Increase weekly cardio toward the set target before cutting food further.");
        } else {
          pushUnique(nextSteps, "Reduce calories (training and/or rest day targets) by ~100–150 kcal.");
        }
        if (cardioPct != null && cardioPct < 70) {
          pushUnique(nextSteps, "Cardio is well below target — add sessions or raise per-session calorie burn.");
        }
      } else if (weightDelta <= CUT_FAST_KG) {
        signals.push({
          category: "weight",
          severity: "warning",
          title: "Fat loss may be too aggressive",
          detail: weeklyWeightLabel + " — risk of muscle loss or poor recovery.",
        });
        pushUnique(nextSteps, "Increase food by ~100–150 kcal on training or rest days.");
      } else {
        signals.push({
          category: "weight",
          severity: "info",
          title: "Weight trend matches cut phase",
          detail: weeklyWeightLabel + ".",
        });
      }
    } else {
      if (weightDelta < BULK_SLOW_KG) {
        signals.push({
          category: "weight",
          severity: weightDelta < 0 ? "critical" : "warning",
          title: "Bulk progress is slower than target",
          detail: weeklyWeightLabel + (weightDelta < 0 ? " — client is losing weight during a bulk." : "."),
        });
        pushUnique(nextSteps, "Increase calories by ~150–250 kcal on training days (or rest days if intake is low).");
      } else if (weightDelta >= BULK_FAST_KG) {
        signals.push({
          category: "weight",
          severity: "warning",
          title: "Bulk rate may be too fast",
          detail: weeklyWeightLabel + " — likely gaining more fat than muscle.",
        });
        pushUnique(nextSteps, "Trim calories by ~100–150 kcal or add low-intensity cardio to tighten the surplus.");
      } else {
        signals.push({
          category: "weight",
          severity: "info",
          title: "Weight trend matches bulk phase",
          detail: weeklyWeightLabel + ".",
        });
      }
    }
  }

  if (avgDailyLoggedCals != null && plannedWeeklyCals != null) {
    const plannedDaily = plannedWeeklyCals / 7;
    const diff = avgDailyLoggedCals - plannedDaily;
    if (phase === PHASE_FAT && diff > 150 && weightDelta != null && weightDelta > CUT_SLOW_KG) {
      signals.push({
        category: "nutrition",
        severity: "warning",
        title: "Logged intake above plan",
        detail: `Averaging ${Math.round(avgDailyLoggedCals)} kcal/day vs ~${Math.round(plannedDaily)} kcal/day planned.`,
      });
      pushUnique(nextSteps, "Review daily calorie tracker — client is eating above plan during a slow cut.");
    }
    if (phase === PHASE_GAIN && diff < -150 && weightDelta != null && weightDelta < BULK_SLOW_KG) {
      signals.push({
        category: "nutrition",
        severity: "warning",
        title: "Logged intake below plan",
        detail: `Averaging ${Math.round(avgDailyLoggedCals)} kcal/day vs ~${Math.round(plannedDaily)} kcal/day planned.`,
      });
      pushUnique(nextSteps, "Client is under-eating vs plan — confirm meals and bump calories on training days.");
    }
  } else if (!nutritionEntries.length) {
    dataNotes.push("No daily calorie tracker entries — nutrition adherence cannot be assessed.");
  }

  if (offplanCount >= 2) {
    signals.push({
      category: "nutrition",
      severity: "warning",
      title: "Repeated off-plan meals",
      detail: `${offplanCount} off-plan meals logged in the last 7 days.`,
    });
    if (phase === PHASE_FAT) {
      pushUnique(nextSteps, "Address off-plan meals — tighten structure or reduce calories elsewhere.");
    }
  }

  if (cardioPct != null && cardioPct < 70) {
    signals.push({
      category: "cardio",
      severity: cardioPct < 50 ? "warning" : "info",
      title: "Cardio below weekly target",
      detail: `${loggedCardio} / ${weeklyCardioTarget} kcal logged (${cardioPct}%).`,
    });
    if (phase === PHASE_FAT && weightDelta != null && weightDelta > CUT_SLOW_KG) {
      pushUnique(nextSteps, "Increase cardio to hit the weekly burn target before adjusting food.");
    }
  } else if (cardioPct != null && cardioPct >= 100) {
    signals.push({
      category: "cardio",
      severity: "info",
      title: "Cardio target met",
      detail: `${loggedCardio} / ${weeklyCardioTarget} kcal logged (${cardioPct}%).`,
    });
  }

  if (stepsPct != null && stepsPct < 80) {
    signals.push({
      category: "steps",
      severity: stepsPct < 60 ? "warning" : "info",
      title: "Steps below target",
      detail: `Averaging ${Math.round(avgSteps ?? 0)} vs ${targets?.stepsTarget ?? "—"} daily target (${stepsPct}%).`,
    });
    if (phase === PHASE_FAT && weightDelta != null && weightDelta > CUT_SLOW_KG) {
      pushUnique(nextSteps, "Raise daily steps toward target to increase energy expenditure.");
    }
  }

  let status: CoachingStatus = "insufficient_data";
  let statusLabel = "Need more data";
  let statusSummary =
    "Log more weigh-ins and check-ins over the next few days before adjusting the plan.";

  const criticalCount = signals.filter((s) => s.severity === "critical").length;
  const warningCount = signals.filter((s) => s.severity === "warning").length;
  const weightGood =
    weightDelta != null &&
    phase === PHASE_FAT &&
    weightDelta <= CUT_SLOW_KG &&
    weightDelta > CUT_FAST_KG;
  const bulkGood =
    weightDelta != null &&
    phase === PHASE_GAIN &&
    weightDelta >= BULK_SLOW_KG &&
    weightDelta < BULK_FAST_KG;

  if (weightDelta == null || (weighInsThisWeek < 2 && weighInsPrevWeek < 2)) {
    status = "insufficient_data";
  } else if (criticalCount > 0 || (phase === PHASE_FAT && weightDelta >= 0)) {
    status = "off_track";
    statusLabel = "Off track";
    statusSummary =
      phase === PHASE_GAIN
        ? "Progress is moving the wrong way for a bulk — adjust food and review adherence."
        : "Cut progress has stalled or reversed — intervention needed on food, cardio, or adherence.";
  } else if (warningCount > 0 || nextSteps.length > 0) {
    status = "needs_attention";
    statusLabel = "Needs attention";
    statusSummary =
      weightGood || bulkGood
        ? "Weight trend is acceptable but other habits need a nudge."
        : "One or more levers (food, cardio, steps, logging) should be adjusted this week.";
  } else {
    status = "on_track";
    statusLabel = "On track";
    statusSummary =
      phase === PHASE_GAIN
        ? "Weight is climbing at a sensible rate and activity targets look healthy."
        : "Weight is dropping at a sustainable pace and activity targets look healthy.";
    pushUnique(nextSteps, "Maintain current calories and cardio — recheck in 7–10 days.");
  }

  if (nextSteps.length === 0 && status === "insufficient_data") {
    pushUnique(nextSteps, "Ask the client to log weight daily and complete check-ins for clearer guidance.");
  }

  return {
    status,
    statusLabel,
    statusSummary,
    phase,
    phaseLabel,
    weeklyWeightChangeKg: weightDelta,
    weeklyWeightLabel,
    signals,
    nextSteps,
    dataNotes,
  };
}

import { query } from "../db.js";
import { coachingRoadmapTableExists } from "../lib/db-schema.js";
import {
  effectiveTodayIso,
  isValidDateIso,
  mondayOnOrBefore,
} from "../lib/dates.js";
import {
  planChangesApplyToFromRoadmap,
  resolvePlanChangesWeekStart,
} from "../lib/plan-changes-week.js";
import { upsertUserJson } from "../lib/upsert.js";

export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealRow {
  ingredientId: number;
  weightGrams: number;
}

export interface MealAlternative {
  name: string;
  rows: MealRow[];
}

export interface Meal {
  name: string;
  rows: MealRow[];
  alternatives?: MealAlternative[];
  alternative?: MealAlternative | null;
  activeOption?: "primary" | "alternative";
  activeAlternativeIndex?: number | null;
}

function activeRows(meal: Meal): MealRow[] {
  const alts = meal.alternatives?.length
    ? meal.alternatives
    : meal.alternative
      ? [meal.alternative]
      : [];

  if (meal.activeAlternativeIndex != null && alts[meal.activeAlternativeIndex]?.rows) {
    return alts[meal.activeAlternativeIndex].rows;
  }

  if (meal.activeOption === "alternative" && meal.alternative?.rows) {
    return meal.alternative.rows;
  }

  return meal.rows ?? [];
}

function defaultRoadmap(todayIso: string) {
  return {
    startDate: mondayOnOrBefore(todayIso),
    weekCount: 52,
    weeks: {} as Record<string, unknown>,
    planChangesApplyTo: "current_week" as const,
  };
}

async function loadRoadmap(userId: string, todayIso: string) {
  if (!(await coachingRoadmapTableExists())) {
    return defaultRoadmap(todayIso);
  }
  const res = await query<{ roadmap_json: unknown }>(
    "SELECT roadmap_json FROM coaching_roadmap WHERE user_id = $1 LIMIT 1",
    [userId]
  );
  const row = res.rows[0];
  if (!row?.roadmap_json || typeof row.roadmap_json !== "object") {
    return defaultRoadmap(todayIso);
  }
  return row.roadmap_json as {
    startDate?: string;
    weekCount?: number;
    weeks?: Record<string, Record<string, unknown>>;
    planChangesApplyTo?: unknown;
  };
}

async function saveRoadmap(userId: string, roadmap: unknown): Promise<void> {
  if (!(await coachingRoadmapTableExists())) return;
  await upsertUserJson("coaching_roadmap", userId, roadmap);
}

function normalizeRoadmapStartDate(roadmap: { startDate?: string }, todayIso: string): string {
  let startDate = String(roadmap.startDate ?? "").trim();
  if (!isValidDateIso(startDate)) {
    startDate = mondayOnOrBefore(todayIso);
    roadmap.startDate = startDate;
  }
  return startDate;
}

export async function computeMealTotals(meals: Meal[]): Promise<MacroTotals> {
  const ingredientIds = new Set<number>();
  for (const meal of meals) {
    for (const row of meal.rows ?? []) {
      if (row.ingredientId > 0) ingredientIds.add(row.ingredientId);
    }
    for (const alt of meal.alternatives ?? []) {
      for (const row of alt.rows ?? []) {
        if (row.ingredientId > 0) ingredientIds.add(row.ingredientId);
      }
    }
    for (const row of meal.alternative?.rows ?? []) {
      if (row.ingredientId > 0) ingredientIds.add(row.ingredientId);
    }
  }

  const catalog = new Map<
    number,
    {
      kcal_per_100g: number;
      protein_per_100g: number;
      carbs_per_100g: number;
      fat_per_100g: number;
    }
  >();

  if (ingredientIds.size > 0) {
    const ids = [...ingredientIds];
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");
    const res = await query<{
      id: number;
      kcal_per_100g: string;
      protein_per_100g: string;
      carbs_per_100g: string;
      fat_per_100g: string;
    }>(
      `SELECT id, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g
       FROM ingredient_catalog WHERE id IN (${placeholders})`,
      ids
    );
    for (const row of res.rows) {
      catalog.set(row.id, {
        kcal_per_100g: Number(row.kcal_per_100g),
        protein_per_100g: Number(row.protein_per_100g),
        carbs_per_100g: Number(row.carbs_per_100g),
        fat_per_100g: Number(row.fat_per_100g),
      });
    }
  }

  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const meal of meals) {
    for (const row of activeRows(meal)) {
      const ing = catalog.get(row.ingredientId);
      const grams = Number(row.weightGrams);
      if (!ing || grams <= 0) {
        continue;
      }
      const ratio = grams / 100;
      totals.calories += ratio * ing.kcal_per_100g;
      totals.protein += ratio * ing.protein_per_100g;
      totals.carbs += ratio * ing.carbs_per_100g;
      totals.fat += ratio * ing.fat_per_100g;
    }
  }

  return {
    calories: Math.round(totals.calories),
    protein: Math.round(totals.protein),
    carbs: Math.round(totals.carbs),
    fat: Math.round(totals.fat),
  };
}

function sanitizeCardioTargets(targets: Record<string, unknown>) {
  return {
    stepsTarget: Math.max(0, Math.trunc(Number(targets.stepsTarget) || 0)),
    cardioCalories: Math.max(0, Math.trunc(Number(targets.cardioCalories) || 0)),
    cardioSessions: Math.max(0, Math.trunc(Number(targets.cardioSessions) || 0)),
  };
}

export async function syncTrainingMealsToCoachingRoadmap(
  userId: string,
  meals: Meal[],
  devDateHeader?: string
): Promise<boolean> {
  const totals = await computeMealTotals(meals);
  if (totals.calories <= 0) {
    return false;
  }

  const today = effectiveTodayIso(devDateHeader);
  const roadmap = await loadRoadmap(userId, today);
  const startDate = normalizeRoadmapStartDate(roadmap, today);

  const applyTo = planChangesApplyToFromRoadmap(roadmap);
  const weekStart = resolvePlanChangesWeekStart(startDate, today, applyTo);
  if (!roadmap.weeks || typeof roadmap.weeks !== "object") {
    roadmap.weeks = {};
  }

  const existing = (roadmap.weeks[weekStart] ?? {
    phase: "fat_loss",
    trainingDays: 5,
    notes: "",
  }) as Record<string, unknown>;

  const prevSnap =
    existing.mealSnapshot && typeof existing.mealSnapshot === "object"
      ? (existing.mealSnapshot as Record<string, unknown>)
      : {};

  roadmap.weeks[weekStart] = {
    ...existing,
    mealSnapshot: {
      capturedAt: weekStart,
      updatedAt: today,
      training: totals,
      rest: prevSnap.rest ?? null,
    },
  };

  await saveRoadmap(userId, roadmap);
  return true;
}

export async function syncRestMealsToCoachingRoadmap(
  userId: string,
  meals: Meal[],
  devDateHeader?: string
): Promise<boolean> {
  const totals = await computeMealTotals(meals);
  if (totals.calories <= 0) {
    return false;
  }

  const today = effectiveTodayIso(devDateHeader);
  const roadmap = await loadRoadmap(userId, today);
  const startDate = normalizeRoadmapStartDate(roadmap, today);

  const applyTo = planChangesApplyToFromRoadmap(roadmap);
  const weekStart = resolvePlanChangesWeekStart(startDate, today, applyTo);
  if (!roadmap.weeks || typeof roadmap.weeks !== "object") {
    roadmap.weeks = {};
  }

  const existing = (roadmap.weeks[weekStart] ?? {
    phase: "fat_loss",
    trainingDays: 5,
    notes: "",
  }) as Record<string, unknown>;

  const prevSnap =
    existing.mealSnapshot && typeof existing.mealSnapshot === "object"
      ? (existing.mealSnapshot as Record<string, unknown>)
      : {};

  roadmap.weeks[weekStart] = {
    ...existing,
    mealSnapshot: {
      capturedAt: weekStart,
      updatedAt: today,
      training: prevSnap.training ?? null,
      rest: totals,
    },
  };

  await saveRoadmap(userId, roadmap);
  return true;
}

export async function syncCardioTargetsToCoachingRoadmap(
  userId: string,
  targets: Record<string, unknown>,
  devDateHeader?: string
): Promise<boolean> {
  const normalized = sanitizeCardioTargets(targets);
  const today = effectiveTodayIso(devDateHeader);
  const roadmap = await loadRoadmap(userId, today);
  const startDate = normalizeRoadmapStartDate(roadmap, today);

  const applyTo = planChangesApplyToFromRoadmap(roadmap);
  const weekStart = resolvePlanChangesWeekStart(startDate, today, applyTo);
  if (!roadmap.weeks || typeof roadmap.weeks !== "object") {
    roadmap.weeks = {};
  }

  const existing = roadmap.weeks[weekStart] ?? {
    phase: "fat_loss",
    trainingDays: 5,
    notes: "",
  };

  roadmap.weeks[weekStart] = {
    ...existing,
    targetsSnapshot: {
      ...normalized,
      capturedAt: weekStart,
      updatedAt: today,
    },
  };

  await saveRoadmap(userId, roadmap);
  return true;
}

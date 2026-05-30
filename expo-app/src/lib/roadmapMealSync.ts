import { addDays, mondayOfWeek, parseISO, toISO } from "./date";
import * as DevDate from "./devDate";
import { apiFetch } from "../api/client";
import { dailyTotalsFromMeals, type IngredientCatalogItem, type Meal } from "./mealMacros";
import { defaultRoadmap, type Roadmap } from "./coachingRoadmap";
import {
  normalizePlanChangesApplyTo,
  resolvePlanChangesWeekStart,
} from "./planChangesWeek";

export function weekStartForRoadmap(roadmapStartDate: string, dateIso?: string): string {
  const start = mondayOfWeek(parseISO(roadmapStartDate));
  const d = parseISO(dateIso || DevDate.realTodayISO());
  if (d < start) return toISO(start);
  const msPerDay = 86400000;
  const days = Math.floor((d.getTime() - start.getTime()) / msPerDay);
  const weekIndex = Math.floor(days / 7);
  return toISO(addDays(start, weekIndex * 7));
}

export function roundMacros(totals: {
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}) {
  return {
    calories: Math.round(Number(totals.calories) || 0),
    protein: Math.round(Number(totals.protein) || 0),
    carbs: Math.round(Number(totals.carbs) || 0),
    fat: Math.round(Number(totals.fat) || 0),
  };
}

export async function syncTrainingMealsToRoadmap(
  meals: Meal[],
  catalog: IngredientCatalogItem[]
): Promise<{ ok: boolean; reason?: string; weekStart?: string }> {
  const totals = dailyTotalsFromMeals(meals, catalog);
  if (totals.calories <= 0) {
    return { ok: false, reason: "no_macros" };
  }

  const data = await apiFetch<{ roadmap: Roadmap }>("/coaching-roadmap.php");
  const roadmap = data.roadmap || defaultRoadmap();
  const today = await DevDate.todayISO();
  const applyTo = normalizePlanChangesApplyTo(roadmap.planChangesApplyTo);
  const weekStart = resolvePlanChangesWeekStart(roadmap.startDate, today, applyTo);

  if (!roadmap.weeks || typeof roadmap.weeks !== "object") {
    roadmap.weeks = {};
  }

  const existing = roadmap.weeks[weekStart] || {
    phase: "fat_loss" as const,
    trainingDays: 5,
    notes: "",
  };

  const prevSnap =
    existing.mealSnapshot && typeof existing.mealSnapshot === "object"
      ? existing.mealSnapshot
      : {};

  roadmap.weeks[weekStart] = {
    ...existing,
    mealSnapshot: {
      capturedAt: weekStart,
      updatedAt: today,
      training: roundMacros(totals),
      rest: prevSnap.rest != null ? prevSnap.rest : null,
    },
  };

  await apiFetch("/coaching-roadmap.php", {
    method: "POST",
    body: roadmap,
  });

  return { ok: true, weekStart };
}

export async function syncRestMealsToRoadmap(
  meals: Meal[],
  catalog: IngredientCatalogItem[]
): Promise<{ ok: boolean; reason?: string; weekStart?: string }> {
  const totals = dailyTotalsFromMeals(meals, catalog);
  if (totals.calories <= 0) {
    return { ok: false, reason: "no_macros" };
  }

  const data = await apiFetch<{ roadmap: Roadmap }>("/coaching-roadmap.php");
  const roadmap = data.roadmap || defaultRoadmap();
  const today = await DevDate.todayISO();
  const applyTo = normalizePlanChangesApplyTo(roadmap.planChangesApplyTo);
  const weekStart = resolvePlanChangesWeekStart(roadmap.startDate, today, applyTo);

  if (!roadmap.weeks || typeof roadmap.weeks !== "object") {
    roadmap.weeks = {};
  }

  const existing = roadmap.weeks[weekStart] || {
    phase: "fat_loss" as const,
    trainingDays: 5,
    notes: "",
  };

  const prevSnap =
    existing.mealSnapshot && typeof existing.mealSnapshot === "object"
      ? existing.mealSnapshot
      : {};

  roadmap.weeks[weekStart] = {
    ...existing,
    mealSnapshot: {
      capturedAt: weekStart,
      updatedAt: today,
      training: prevSnap.training != null ? prevSnap.training : null,
      rest: roundMacros(totals),
    },
  };

  await apiFetch("/coaching-roadmap.php", {
    method: "POST",
    body: roadmap,
  });

  return { ok: true, weekStart };
}

export async function syncCardioTargetsToRoadmap(targets: {
  stepsTarget?: number;
  cardioCalories?: number;
  cardioSessions?: number;
}): Promise<{ ok: boolean; weekStart?: string }> {
  const data = await apiFetch<{ roadmap: Roadmap }>("/coaching-roadmap.php");
  const roadmap = data.roadmap || defaultRoadmap();
  const today = await DevDate.todayISO();
  const applyTo = normalizePlanChangesApplyTo(roadmap.planChangesApplyTo);
  const weekStart = resolvePlanChangesWeekStart(roadmap.startDate, today, applyTo);

  const normalized = {
    stepsTarget: Math.max(0, Math.round(Number(targets.stepsTarget) || 0)),
    cardioCalories: Math.max(0, Math.round(Number(targets.cardioCalories) || 0)),
    cardioSessions: Math.max(0, Math.round(Number(targets.cardioSessions) || 0)),
  };

  if (!roadmap.weeks || typeof roadmap.weeks !== "object") {
    roadmap.weeks = {};
  }

  const existing = roadmap.weeks[weekStart] || {
    phase: "fat_loss" as const,
    trainingDays: 5,
    notes: "",
  };

  roadmap.weeks[weekStart] = {
    ...existing,
    targetsSnapshot: {
      capturedAt: weekStart,
      updatedAt: today,
      ...normalized,
    },
  };

  await apiFetch("/coaching-roadmap.php", {
    method: "POST",
    body: roadmap,
  });

  return { ok: true, weekStart };
}

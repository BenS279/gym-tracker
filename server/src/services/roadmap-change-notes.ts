import { query } from "../db.js";
import { effectiveTodayIso, isValidDateIso, mondayOnOrBefore } from "../lib/dates.js";
import { coachingRoadmapTableExists } from "../lib/db-schema.js";
import {
  planChangesApplyToFromRoadmap,
  resolvePlanChangesWeekStart,
} from "../lib/plan-changes-week.js";
import {
  getMealAlternatives,
  mealHasAnyIngredientRows,
  resolveActiveAlternativeIndex,
} from "../lib/meal-options.js";
import { upsertUserJson } from "../lib/upsert.js";
import type { Meal, MealRow } from "./roadmap-sync.js";

export interface CardioTargets {
  stepsTarget: number;
  cardioCalories: number;
  cardioSessions: number;
}

export interface SupplementEntry {
  name: string;
  dosage: string;
  whenToTake: string;
}

export interface WorkoutSetSnap {
  setNumber: number;
  repMin: number;
  repMax: number;
}

export interface WorkoutExerciseSnap {
  exerciseName: string;
  sets: WorkoutSetSnap[];
}

export interface WorkoutDaySnap {
  name: string;
  dayType: "workout" | "rest";
  exercises: WorkoutExerciseSnap[];
}

export interface WorkoutProgramSnap {
  name: string;
  days: WorkoutDaySnap[];
}

function formatDateUk(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}/${Number(y)}`;
}

function formatNoteLine(category: string, detail: string, todayIso: string): string {
  return `[${formatDateUk(todayIso)}] ${category}: ${detail}`;
}

function formatRepRange(repMin: number, repMax: number): string {
  if (repMin === repMax) return String(repMin);
  return `${repMin}–${repMax}`;
}

function isEmptyMealPlan(meals: Meal[] | null | undefined): boolean {
  if (!meals || !Array.isArray(meals)) return true;
  return meals.every((meal) => !mealHasAnyIngredientRows(meal));
}

function mealRowKey(mealIndex: number, option: string, row: MealRow): string {
  return `${mealIndex}:${option}:${row.ingredientId}`;
}

function mealSlotKey(mealIndex: number, option: string): string {
  return `${mealIndex}:${option}`;
}

function mealSlotLabel(meals: Meal[], mealIndex: number): string {
  const meal = meals[mealIndex];
  if (!meal) return `Meal ${mealIndex + 1}`;
  return String(meal.name || `Meal ${mealIndex + 1}`).trim();
}

function parseMealRowKey(key: string): {
  mealIndex: number;
  option: string;
  ingredientId: number;
} {
  const [mealIndex, option, ingredientId] = key.split(":");
  return {
    mealIndex: Number(mealIndex),
    option,
    ingredientId: Number(ingredientId),
  };
}

function collectMealRows(
  meals: Meal[],
  target: Map<string, { mealName: string; grams: number }>
): void {
  meals.forEach((meal, mealIndex) => {
    const primaryName = String(meal.name || `Meal ${mealIndex + 1}`).trim();
    for (const row of meal.rows ?? []) {
      if (row.ingredientId <= 0 || row.weightGrams <= 0) continue;
      target.set(mealRowKey(mealIndex, "primary", row), {
        mealName: primaryName,
        grams: row.weightGrams,
      });
    }
    getMealAlternatives(meal).forEach((alt, altIndex) => {
      const altName = String(alt.name || `${primaryName} (alt)`).trim();
      for (const row of alt.rows ?? []) {
        if (row.ingredientId <= 0 || row.weightGrams <= 0) continue;
        target.set(mealRowKey(mealIndex, String(altIndex), row), {
          mealName: altName,
          grams: row.weightGrams,
        });
      }
    });
  });
}

export type MealPlanKind = "training" | "rest";

function mealPlanDetailPrefix(planKind: MealPlanKind): string {
  return planKind === "rest" ? "Rest day - " : "";
}

export async function loadIngredientNames(ids: number[]): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (ids.length === 0) return map;
  const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");
  const res = await query<{ id: number; name: string }>(
    `SELECT id, name FROM ingredient_catalog WHERE id IN (${placeholders})`,
    ids
  );
  for (const row of res.rows) {
    map.set(row.id, row.name);
  }
  return map;
}

export function diffMealPlanChanges(
  previous: Meal[] | null,
  next: Meal[],
  ingredientNames: Map<number, string>,
  todayIso: string,
  options?: { planKind?: MealPlanKind }
): string[] {
  if (isEmptyMealPlan(previous)) return [];

  const planKind = options?.planKind ?? "training";
  const detailPrefix = mealPlanDetailPrefix(planKind);
  const detail = (text: string) => `${detailPrefix}${text}`;

  const prev = Array.isArray(previous) ? previous : [];
  const lines: string[] = [];

  const prevRows = new Map<string, { mealName: string; grams: number }>();
  const nextRows = new Map<string, { mealName: string; grams: number }>();

  collectMealRows(prev, prevRows);
  collectMealRows(next, nextRows);

  const removedBySlot = new Map<string, Array<{ ingredientId: number; grams: number }>>();
  const addedBySlot = new Map<string, Array<{ ingredientId: number; grams: number }>>();

  const pushToSlot = (
    map: Map<string, Array<{ ingredientId: number; grams: number }>>,
    slot: string,
    row: { ingredientId: number; grams: number }
  ) => {
    const list = map.get(slot) ?? [];
    list.push(row);
    map.set(slot, list);
  };

  for (const [key, nextRow] of nextRows) {
    const prevRow = prevRows.get(key);
    const { mealIndex, option, ingredientId } = parseMealRowKey(key);
    const slot = mealSlotKey(mealIndex, option);
    if (!prevRow) {
      pushToSlot(addedBySlot, slot, { ingredientId, grams: nextRow.grams });
      continue;
    }
    if (Math.abs(prevRow.grams - nextRow.grams) >= 0.5) {
      const ingName = ingredientNames.get(ingredientId) ?? `Ingredient #${ingredientId}`;
      const label = mealSlotLabel(next, mealIndex);
      lines.push(
        formatNoteLine(
          "Nutrition",
          detail(
            `${label} - Changed ${Math.round(prevRow.grams)}g ${ingName} to ${Math.round(nextRow.grams)}g ${ingName}.`
          ),
          todayIso
        )
      );
    }
  }

  for (const [key, prevRow] of prevRows) {
    if (nextRows.has(key)) continue;
    const { mealIndex, option, ingredientId } = parseMealRowKey(key);
    pushToSlot(removedBySlot, mealSlotKey(mealIndex, option), {
      ingredientId,
      grams: prevRow.grams,
    });
  }

  const slotKeys = new Set([...removedBySlot.keys(), ...addedBySlot.keys()]);
  for (const slot of slotKeys) {
    const removed = [...(removedBySlot.get(slot) ?? [])];
    const added = [...(addedBySlot.get(slot) ?? [])];
    const mealIndex = Number(slot.split(":")[0]);
    const label = mealSlotLabel(next, mealIndex);

    while (removed.length > 0 && added.length > 0) {
      const from = removed.shift()!;
      const to = added.shift()!;
      const fromName =
        ingredientNames.get(from.ingredientId) ?? `Ingredient #${from.ingredientId}`;
      const toName = ingredientNames.get(to.ingredientId) ?? `Ingredient #${to.ingredientId}`;
      lines.push(
        formatNoteLine(
          "Nutrition",
          detail(
            `${label} - Changed ${Math.round(from.grams)}g ${fromName} for ${Math.round(to.grams)}g ${toName}.`
          ),
          todayIso
        )
      );
    }

    for (const row of removed) {
      const ingName =
        ingredientNames.get(row.ingredientId) ?? `Ingredient #${row.ingredientId}`;
      lines.push(
        formatNoteLine(
          "Nutrition",
          detail(`${label} - Removed ${Math.round(row.grams)}g ${ingName}.`),
          todayIso
        )
      );
    }
    for (const row of added) {
      const ingName =
        ingredientNames.get(row.ingredientId) ?? `Ingredient #${row.ingredientId}`;
      lines.push(
        formatNoteLine(
          "Nutrition",
          detail(`${label} - Added ${Math.round(row.grams)}g ${ingName}.`),
          todayIso
        )
      );
    }
  }

  next.forEach((meal, mealIndex) => {
    const prevMeal = prev[mealIndex];
    const prevAlts = getMealAlternatives(prevMeal ?? {});
    const nextAlts = getMealAlternatives(meal);
    for (let i = prevAlts.length; i < nextAlts.length; i++) {
      lines.push(
        formatNoteLine(
          "Nutrition",
          detail(`Added alternative "${nextAlts[i].name}" for ${meal.name}.`),
          todayIso
        )
      );
    }

    const prevActive = resolveActiveAlternativeIndex(prevMeal ?? {});
    const nextActive = resolveActiveAlternativeIndex(meal);
    if (prevMeal && prevActive !== nextActive) {
      const label =
        nextActive == null
          ? meal.name
          : nextAlts[nextActive]?.name ?? `${meal.name} (alt)`;
      lines.push(
        formatNoteLine(
          "Nutrition",
          detail(`Selected "${label}" for ${meal.name}.`),
          todayIso
        )
      );
    }
  });

  const prevMealCount = prev.length;
  const nextMealCount = next.length;
  if (nextMealCount > prevMealCount) {
    for (let i = prevMealCount; i < nextMealCount; i++) {
      const name = String(next[i]?.name || `Meal ${i + 1}`).trim();
      lines.push(formatNoteLine("Nutrition", detail(`Added meal "${name}".`), todayIso));
    }
  } else if (nextMealCount < prevMealCount) {
    for (let i = nextMealCount; i < prevMealCount; i++) {
      const name = String(prev[i]?.name || `Meal ${i + 1}`).trim();
      lines.push(formatNoteLine("Nutrition", detail(`Removed meal "${name}".`), todayIso));
    }
  }

  return lines;
}

export function diffCardioTargetChanges(
  previous: CardioTargets | null,
  next: CardioTargets,
  todayIso: string
): string[] {
  if (previous == null) return [];

  const lines: string[] = [];
  if (previous.stepsTarget !== next.stepsTarget) {
    lines.push(
      formatNoteLine(
        "Cardio & steps",
        `Daily steps target changed from ${previous.stepsTarget.toLocaleString()} to ${next.stepsTarget.toLocaleString()}.`,
        todayIso
      )
    );
  }
  if (previous.cardioCalories !== next.cardioCalories) {
    lines.push(
      formatNoteLine(
        "Cardio & steps",
        `Weekly cardio calories target changed from ${previous.cardioCalories} to ${next.cardioCalories}.`,
        todayIso
      )
    );
  }
  if (previous.cardioSessions !== next.cardioSessions) {
    lines.push(
      formatNoteLine(
        "Cardio & steps",
        `Weekly cardio sessions target changed from ${previous.cardioSessions} to ${next.cardioSessions}.`,
        todayIso
      )
    );
  }
  return lines;
}

function supplementKey(s: SupplementEntry): string {
  return s.name.toLowerCase();
}

export function diffSupplementChanges(
  previous: SupplementEntry[] | null,
  next: SupplementEntry[],
  todayIso: string
): string[] {
  if (!previous || previous.length === 0) return [];

  const lines: string[] = [];
  const prevMap = new Map(previous.map((s) => [supplementKey(s), s]));
  const nextMap = new Map(next.map((s) => [supplementKey(s), s]));

  for (const [key, item] of nextMap) {
    const old = prevMap.get(key);
    if (!old) {
      lines.push(
        formatNoteLine(
          "Supplements",
          `Added ${item.name}${item.dosage ? ` (${item.dosage})` : ""}.`,
          todayIso
        )
      );
      continue;
    }
    if (old.dosage !== item.dosage || old.whenToTake !== item.whenToTake) {
      const parts: string[] = [`Updated ${item.name}`];
      if (old.dosage !== item.dosage) {
        parts.push(`dosage ${old.dosage || "—"} → ${item.dosage || "—"}`);
      }
      if (old.whenToTake !== item.whenToTake) {
        parts.push(`timing ${old.whenToTake || "—"} → ${item.whenToTake || "—"}`);
      }
      lines.push(formatNoteLine("Supplements", parts.join("; ") + ".", todayIso));
    }
  }

  for (const [key, item] of prevMap) {
    if (!nextMap.has(key)) {
      lines.push(formatNoteLine("Supplements", `Removed ${item.name}.`, todayIso));
    }
  }

  return lines;
}

export function programHasWorkoutContent(snap: WorkoutProgramSnap): boolean {
  return snap.days.some(
    (d) => d.dayType === "workout" && d.exercises.some((e) => e.sets.length > 0)
  );
}

export async function loadExerciseNames(ids: number[]): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (ids.length === 0) return map;
  const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");
  const res = await query<{ id: number; name: string }>(
    `SELECT id, name FROM exercise_catalog WHERE id IN (${placeholders})`,
    ids
  );
  for (const row of res.rows) {
    map.set(row.id, row.name);
  }
  return map;
}

export async function buildWorkoutSnapFromSaveBody(
  body: Record<string, unknown>
): Promise<WorkoutProgramSnap> {
  const days = Array.isArray(body.days) ? body.days : [];
  const exerciseIds = new Set<number>();

  for (const d of days) {
    const day = d as Record<string, unknown>;
    if (day.dayType === "rest" || !Array.isArray(day.exercises)) continue;
    for (const ex of day.exercises) {
      const row = ex as Record<string, unknown>;
      const exerciseId = Math.trunc(Number(row.exerciseId ?? 0));
      if (exerciseId > 0) exerciseIds.add(exerciseId);
    }
  }

  const exerciseNames = await loadExerciseNames([...exerciseIds]);
  const outDays: WorkoutDaySnap[] = [];

  for (const d of days) {
    const day = d as Record<string, unknown>;
    const dayType = day.dayType === "rest" ? "rest" : "workout";
    const exercises: WorkoutExerciseSnap[] = [];
    if (dayType === "workout" && Array.isArray(day.exercises)) {
      for (const ex of day.exercises) {
        const row = ex as Record<string, unknown>;
        const exerciseId = Math.trunc(Number(row.exerciseId ?? 0));
        const exerciseName =
          exerciseNames.get(exerciseId) ??
          String(row.exerciseName ?? row.name ?? "Exercise").trim();
        const sets: WorkoutSetSnap[] = [];
        const rawSets = Array.isArray(row.sets) ? row.sets : [];
        for (const s of rawSets) {
          const set = s as Record<string, unknown>;
          sets.push({
            setNumber: Math.trunc(Number(set.setNumber) || sets.length + 1),
            repMin: Math.trunc(Number(set.repMin) || 8),
            repMax: Math.max(
              Math.trunc(Number(set.repMin) || 8),
              Math.trunc(Number(set.repMax) || 12)
            ),
          });
        }
        sets.sort((a, b) => a.setNumber - b.setNumber);
        exercises.push({ exerciseName, sets });
      }
    }
    outDays.push({
      name: String(day.name ?? "Day").trim(),
      dayType,
      exercises,
    });
  }

  return {
    name: String(body.name ?? "Program").trim(),
    days: outDays,
  };
}

export function diffWorkoutProgramChanges(
  previous: WorkoutProgramSnap | null,
  next: WorkoutProgramSnap,
  todayIso: string
): string[] {
  if (!previous) return [];

  const lines: string[] = [];
  if (previous.name !== next.name) {
    lines.push(
      formatNoteLine(
        "Training plan",
        `Program renamed from "${previous.name}" to "${next.name}".`,
        todayIso
      )
    );
  }

  const prevDays = new Map(previous.days.map((d) => [d.name.toLowerCase(), d]));
  const nextDays = new Map(next.days.map((d) => [d.name.toLowerCase(), d]));

  for (const [dayKey, day] of nextDays) {
    const prevDay = prevDays.get(dayKey);
    if (!prevDay) {
      lines.push(
        formatNoteLine("Training plan", `Added training day "${day.name}".`, todayIso)
      );
      continue;
    }
    if (prevDay.dayType !== day.dayType) {
      lines.push(
        formatNoteLine(
          "Training plan",
          `"${day.name}" changed from ${prevDay.dayType} to ${day.dayType}.`,
          todayIso
        )
      );
    }

    const prevEx = new Map(
      prevDay.exercises.map((e) => [e.exerciseName.toLowerCase(), e])
    );
    const nextEx = new Map(day.exercises.map((e) => [e.exerciseName.toLowerCase(), e]));

    for (const [exKey, ex] of nextEx) {
      const prevExRow = prevEx.get(exKey);
      if (!prevExRow) {
        lines.push(
          formatNoteLine(
            "Training plan",
            `Added ${ex.exerciseName} to ${day.name}.`,
            todayIso
          )
        );
        continue;
      }

      const prevSets = new Map(prevExRow.sets.map((s) => [s.setNumber, s]));
      const nextSets = new Map(ex.sets.map((s) => [s.setNumber, s]));

      for (const [setNum, set] of nextSets) {
        const prevSet = prevSets.get(setNum);
        if (!prevSet) {
          lines.push(
            formatNoteLine(
              "Training plan",
              `Added set ${setNum} (${formatRepRange(set.repMin, set.repMax)} reps) to ${ex.exerciseName} on ${day.name}.`,
              todayIso
            )
          );
          continue;
        }
        if (prevSet.repMin !== set.repMin || prevSet.repMax !== set.repMax) {
          lines.push(
            formatNoteLine(
              "Training plan",
              `Changed ${ex.exerciseName} set ${setNum} on ${day.name} from ${formatRepRange(prevSet.repMin, prevSet.repMax)} to ${formatRepRange(set.repMin, set.repMax)} reps.`,
              todayIso
            )
          );
        }
      }

      for (const [setNum] of prevSets) {
        if (!nextSets.has(setNum)) {
          lines.push(
            formatNoteLine(
              "Training plan",
              `Removed set ${setNum} from ${ex.exerciseName} on ${day.name}.`,
              todayIso
            )
          );
        }
      }
    }

    for (const [exKey, ex] of prevEx) {
      if (!nextEx.has(exKey)) {
        lines.push(
          formatNoteLine(
            "Training plan",
            `Removed ${ex.exerciseName} from ${day.name}.`,
            todayIso
          )
        );
      }
    }
  }

  for (const [dayKey, day] of prevDays) {
    if (!nextDays.has(dayKey)) {
      lines.push(
        formatNoteLine("Training plan", `Removed training day "${day.name}".`, todayIso)
      );
    }
  }

  return lines;
}

export async function fetchWorkoutProgramSnapshot(
  userId: string,
  programId: number
): Promise<WorkoutProgramSnap | null> {
  const meta = await query<{ name: string }>(
    `SELECT name FROM workout_programs WHERE id = $1 AND user_id = $2`,
    [programId, userId]
  );
  if (!meta.rows[0]) return null;

  const daysRes = await query<{
    id: number;
    name: string;
    dayType: string;
  }>(
    `SELECT id, name, day_type AS "dayType" FROM program_days
     WHERE program_id = $1 ORDER BY sort_order, id`,
    [programId]
  );

  const days: WorkoutDaySnap[] = [];
  for (const day of daysRes.rows) {
    const dayType = day.dayType === "rest" ? "rest" : "workout";
    const exercises: WorkoutExerciseSnap[] = [];
    if (dayType === "workout") {
      const exRes = await query<{
        pdeId: number;
        exerciseName: string;
      }>(
        `SELECT pde.id AS "pdeId", e.name AS "exerciseName"
         FROM program_day_exercises pde
         JOIN exercise_catalog e ON e.id = pde.exercise_id
         WHERE pde.program_day_id = $1
         ORDER BY pde.sort_order, pde.id`,
        [day.id]
      );
      for (const ex of exRes.rows) {
        const setsRes = await query<{
          setNumber: number;
          repMin: number;
          repMax: number;
        }>(
          `SELECT set_number AS "setNumber", rep_min AS "repMin", rep_max AS "repMax"
           FROM prescribed_sets WHERE program_day_exercise_id = $1 ORDER BY set_number`,
          [ex.pdeId]
        );
        exercises.push({
          exerciseName: ex.exerciseName,
          sets: setsRes.rows.map((s) => ({
            setNumber: s.setNumber,
            repMin: s.repMin,
            repMax: s.repMax,
          })),
        });
      }
    }
    days.push({ name: day.name, dayType, exercises });
  }

  return { name: meta.rows[0].name, days };
}

export async function appendRoadmapChangeNotes(
  userId: string,
  lines: string[],
  devDateHeader?: string
): Promise<void> {
  if (lines.length === 0) return;
  if (!(await coachingRoadmapTableExists())) return;

  const today = effectiveTodayIso(devDateHeader);
  const res = await query<{ roadmap_json: unknown }>(
    "SELECT roadmap_json FROM coaching_roadmap WHERE user_id = $1 LIMIT 1",
    [userId]
  );

  const defaultRoadmap = () => ({
    startDate: mondayOnOrBefore(today),
    weekCount: 52,
    weeks: {} as Record<string, Record<string, unknown>>,
    planChangesApplyTo: "current_week" as const,
  });

  const roadmap =
    res.rows[0]?.roadmap_json && typeof res.rows[0].roadmap_json === "object"
      ? (res.rows[0].roadmap_json as {
          startDate?: string;
          weekCount?: number;
          weeks?: Record<string, Record<string, unknown>>;
          planChangesApplyTo?: unknown;
        })
      : defaultRoadmap();

  let startDate = String(roadmap.startDate ?? "").trim();
  if (!isValidDateIso(startDate)) {
    startDate = mondayOnOrBefore(today);
    roadmap.startDate = startDate;
  }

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

  const prevNotes = String(existing.notes ?? "").trim();
  const block = lines.join("\n");
  const notes = prevNotes ? `${prevNotes}\n${block}` : block;

  roadmap.weeks[weekStart] = {
    ...existing,
    notes: notes.slice(0, 8000),
  };

  await upsertUserJson("coaching_roadmap", userId, roadmap);
}

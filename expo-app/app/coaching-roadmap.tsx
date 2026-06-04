import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from "react-native";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { DevDatePanel } from "../src/components/DevDatePanel";
import { FormInput } from "../src/components/FormInput";
import { MutedText } from "../src/components/MutedText";
import { RoadmapWeekCard } from "../src/components/RoadmapWeekCard";
import { RoadmapTable } from "../src/components/RoadmapTable";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import {
  buildWeekList,
  cloneMacros,
  computeAll,
  defaultRoadmap,
  defaultWeekEntry,
  needsMealSnapshot,
  needsTargetsSnapshot,
  Roadmap,
  RoadmapPhase,
  RoadmapWeekEntry,
  todayISO,
  weekHasStarted,
  type CardioTargets,
  type EntriesByDate,
} from "../src/lib/coachingRoadmap";
import { apiIngredientToCatalogItem } from "../src/lib/foodSearch";
import { dailyTotalsFromMeals, type IngredientCatalogItem, type MacroTotals } from "../src/lib/mealMacros";
import {
  normalizePlanChangesApplyTo,
  resolvePlanChangesWeekStart,
  type PlanChangesApplyTo,
} from "../src/lib/planChangesWeek";
import { PlanChangesApplyToggle } from "../src/components/PlanChangesApplyToggle";
import { useColors } from "../src/theme/ThemeContext";
import { useUnits } from "../src/theme/UnitsContext";
import { useAuth } from "../src/theme/AuthContext";
import {
  canManageNutritionPlans,
  coachedNutritionPlanMessage,
} from "../src/lib/coachingAccess";
import { CoachManagedPlansBanner } from "../src/components/CoachManagedPlansBanner";

export default function CoachingRoadmapScreen() {
  const colors = useColors();
  const { bodyweightUnit } = useUnits();
  const { user } = useAuth();
  const plansEditable = canManageNutritionPlans(user);
  const { width } = useWindowDimensions();
  const showTable = width > 960;
  const [roadmap, setRoadmap] = useState<Roadmap>(defaultRoadmap());
  const [entriesByDate, setEntriesByDate] = useState<EntriesByDate>({});
  const [loading, setLoading] = useState(true);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [startedByWeek, setStartedByWeek] = useState<Record<string, boolean>>({});
  const [todayIso, setTodayIso] = useState("");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);

  const weeks = useMemo(() => buildWeekList(roadmap), [roadmap]);
  const computed = useMemo(
    () => computeAll(weeks, roadmap, entriesByDate, startedByWeek, bodyweightUnit),
    [weeks, roadmap, entriesByDate, startedByWeek, bodyweightUnit]
  );

  const saveRoadmap = useCallback(
    async (next: Roadmap, silent = false) => {
      if (!canManageNutritionPlans(user)) return false;
      if (savingRef.current) return false;
      savingRef.current = true;
      if (!silent) {
        setHint("Saving…");
        setHintError(false);
      }
      try {
        const data = await apiFetch<{ roadmap: Roadmap }>("/coaching-roadmap.php", {
          method: "POST",
          body: next,
        });
        setRoadmap(data.roadmap);
        if (!silent) setHint("Saved.");
        return true;
      } catch (err) {
        setHint(err instanceof Error ? err.message : "Could not save.");
        setHintError(true);
        return false;
      } finally {
        savingRef.current = false;
      }
    },
    []
  );

  const scheduleSave = useCallback(
    (next: Roadmap) => {
      if (!canManageNutritionPlans(user)) return;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveRoadmap(next, false);
      }, 700);
    },
    [saveRoadmap, user]
  );

  const patchWeek = useCallback(
    (weekStart: string, patch: Partial<RoadmapWeekEntry>) => {
      if (!canManageNutritionPlans(user)) return;
      setRoadmap((prev) => {
        const weeksMap = { ...prev.weeks };
        weeksMap[weekStart] = { ...(weeksMap[weekStart] || defaultWeekEntry()), ...patch };
        const next = { ...prev, weeks: weeksMap };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const clampWeekDays = (days: number) => Math.min(7, Math.max(0, Math.round(days)));

  const updateTrainingDays = useCallback(
    (weekStart: string, trainingDays: number) => {
      patchWeek(weekStart, { trainingDays: clampWeekDays(trainingDays) });
    },
    [patchWeek]
  );

  const updateRestDays = useCallback(
    (weekStart: string, restDays: number) => {
      patchWeek(weekStart, { trainingDays: clampWeekDays(7 - restDays) });
    },
    [patchWeek]
  );

  const ensureSnapshots = useCallback(
    async (
      current: Roadmap,
      trainingTotals: MacroTotals | null,
      restTotals: MacroTotals | null,
      targets: CardioTargets,
      started: Record<string, boolean>
    ): Promise<Roadmap | null> => {
      if (!trainingTotals || trainingTotals.calories <= 0) return null;
      let changed = false;
      const weeksMap = { ...current.weeks };
      const built = buildWeekList(current);

      built.forEach((week) => {
        const saved = weeksMap[week.weekStart] || defaultWeekEntry();
        const hasStarted = started[week.weekStart] ?? false;

        if (needsMealSnapshot(week.weekStart, saved, hasStarted)) {
          weeksMap[week.weekStart] = {
            ...saved,
            mealSnapshot: {
              capturedAt: week.weekStart,
              training: cloneMacros(trainingTotals),
              rest: restTotals ? cloneMacros(restTotals) : null,
            },
          };
          changed = true;
        }

        if (needsTargetsSnapshot(week.weekStart, saved, hasStarted)) {
          weeksMap[week.weekStart] = {
            ...saved,
            targetsSnapshot: {
              capturedAt: week.weekStart,
              stepsTarget: targets.stepsTarget,
              cardioCalories: targets.cardioCalories,
              cardioSessions: targets.cardioSessions,
            },
          };
          changed = true;
        }
      });

      if (!changed) return null;
      return { ...current, weeks: weeksMap };
    },
    []
  );

  const syncCurrentWeekFromLive = useCallback(
    async (
      current: Roadmap,
      trainingTotals: MacroTotals | null,
      restTotals: MacroTotals | null,
      targets: CardioTargets
    ): Promise<Roadmap | null> => {
      const today = await todayISO();
      const applyTo = normalizePlanChangesApplyTo(current.planChangesApplyTo);
      const weekStart = resolvePlanChangesWeekStart(current.startDate, today, applyTo);
      const saved = current.weeks[weekStart] || defaultWeekEntry();
      let next = { ...current };
      let changed = false;

      if (trainingTotals && trainingTotals.calories > 0) {
        const prev = saved.mealSnapshot?.training || null;
        const macros = cloneMacros(trainingTotals);
        if (macros && JSON.stringify(prev) !== JSON.stringify(macros)) {
          next = {
            ...next,
            weeks: {
              ...next.weeks,
              [weekStart]: {
                ...saved,
                mealSnapshot: {
                  capturedAt: weekStart,
                  updatedAt: today,
                  training: macros,
                  rest:
                    saved.mealSnapshot?.rest != null
                      ? saved.mealSnapshot.rest
                      : restTotals
                        ? cloneMacros(restTotals)
                        : null,
                },
              },
            },
          };
          changed = true;
        }
      }

      const savedAfter = next.weeks[weekStart] || saved;
      const prevTargets = savedAfter.targetsSnapshot || null;
      const nextTargets = {
        capturedAt: weekStart,
        updatedAt: today,
        stepsTarget: targets.stepsTarget,
        cardioCalories: targets.cardioCalories,
        cardioSessions: targets.cardioSessions,
      };
      if (
        !prevTargets ||
        prevTargets.stepsTarget !== nextTargets.stepsTarget ||
        prevTargets.cardioCalories !== nextTargets.cardioCalories ||
        prevTargets.cardioSessions !== nextTargets.cardioSessions
      ) {
        next = {
          ...next,
          weeks: {
            ...next.weeks,
            [weekStart]: { ...savedAfter, targetsSnapshot: nextTargets },
          },
        };
        changed = true;
      }

      return changed ? next : null;
    },
    []
  );

  const load = useCallback(async () => {
    setLoading(true);
    setHint("Loading…");
    setHintError(false);
    try {
      const [roadmapRes, logRes, trainingMealsRes, restMealsRes, ingRes, targetsRes] =
        await Promise.all([
          apiFetch<{ roadmap: Roadmap }>("/coaching-roadmap.php"),
          apiFetch<{ entries: Array<{ date?: string } & Record<string, unknown>> }>(
            "/daily-log.php"
          ),
          apiFetch<{ meals: unknown[] }>("/training-day-meals.php"),
          apiFetch<{ meals: unknown[] }>("/rest-day-meals.php"),
          apiFetch<{ ingredients: IngredientCatalogItem[] }>("/ingredients.php"),
          apiFetch<{ targets: Partial<CardioTargets> }>("/cardio-targets.php"),
        ]);

      const t = targetsRes.targets || {};
      const targets: CardioTargets = {
        stepsTarget: Number(t.stepsTarget) || 10000,
        cardioCalories: Number(t.cardioCalories) || 200,
        cardioSessions: Number(t.cardioSessions) || 4,
      };

      let nextRoadmap = roadmapRes.roadmap || defaultRoadmap();
      const byDate: EntriesByDate = {};
      (logRes.entries || []).forEach((e) => {
        if (e?.date) byDate[String(e.date).slice(0, 10)] = e;
      });
      setEntriesByDate(byDate);

      const catalog = (ingRes.ingredients || [])
        .map((row) => apiIngredientToCatalogItem(row))
        .filter((row): row is IngredientCatalogItem => row != null);
      const trainingTotalsRaw = dailyTotalsFromMeals(
        trainingMealsRes.meals as Parameters<typeof dailyTotalsFromMeals>[0],
        catalog
      );
      const trainingTotals =
        trainingTotalsRaw.calories > 0 ? trainingTotalsRaw : null;

      const restTotalsRaw = dailyTotalsFromMeals(
        restMealsRes.meals as Parameters<typeof dailyTotalsFromMeals>[0],
        catalog
      );
      const restTotals = restTotalsRaw.calories > 0 ? restTotalsRaw : null;

      const built = buildWeekList(nextRoadmap);
      const started: Record<string, boolean> = {};
      await Promise.all(
        built.map(async (w) => {
          started[w.weekStart] = await weekHasStarted(w.weekStart);
        })
      );
      setStartedByWeek(started);

      const synced = await syncCurrentWeekFromLive(
        nextRoadmap,
        trainingTotals,
        restTotals,
        targets
      );
      if (synced) {
        nextRoadmap = synced;
        await saveRoadmap(synced, true);
      }

      const withSnapshots = await ensureSnapshots(
        nextRoadmap,
        trainingTotals,
        restTotals,
        targets,
        started
      );
      if (withSnapshots) {
        nextRoadmap = withSnapshots;
        await saveRoadmap(withSnapshots, true);
      }

      setRoadmap(nextRoadmap);
      setTodayIso(await todayISO());
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load roadmap.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, [ensureSnapshots, saveRoadmap, syncCurrentWeekFromLive]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStartDate = (startDate: string) => {
    setRoadmap((prev) => {
      const next = { ...prev, startDate };
      scheduleSave(next);
      return next;
    });
  };

  const updateWeekCount = (weekCount: string) => {
    const n = Math.min(104, Math.max(4, Number(weekCount) || roadmap.weekCount || 52));
    setRoadmap((prev) => {
      const next = { ...prev, weekCount: n };
      scheduleSave(next);
      return next;
    });
  };

  const updatePlanChangesApplyTo = (applyTo: PlanChangesApplyTo) => {
    setRoadmap((prev) => {
      const next = { ...prev, planChangesApplyTo: applyTo };
      scheduleSave(next);
      return next;
    });
  };

  return (
    <Screen>
      <AppHeader subtitle="Coaching Roadmap" back />
      <CoachManagedPlansBanner user={user} />

      <Card>
        <SectionTitle style={{ marginBottom: 10 }}>Plan setup</SectionTitle>
        <MutedText style={{ marginBottom: 12 }}>
          Weeks start every Monday. Bodyweight is the weekly average from Daily Check in
          (25–400 kg only). Training macros and steps/cardio targets only appear once a
          week has started.
        </MutedText>
        {todayIso ? (
          <PlanChangesApplyToggle
            roadmapStartDate={roadmap.startDate}
            todayIso={todayIso}
            value={roadmap.planChangesApplyTo}
            onChange={updatePlanChangesApplyTo}
          />
        ) : null}
        <DevDatePanel compact />
        <View style={[styles.toolbarGrid, { marginTop: 12 }]}>
          <FormInput
            label="First Monday"
            value={roadmap.startDate}
            onChangeText={updateStartDate}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
          />
          <FormInput
            label="Weeks to show"
            value={String(roadmap.weekCount || 52)}
            onChangeText={updateWeekCount}
            keyboardType="number-pad"
          />
        </View>
      </Card>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} size="large" />
          <MutedText>Loading roadmap…</MutedText>
        </View>
      ) : showTable ? (
        <Card>
          <RoadmapTable
            weeks={weeks}
            computed={computed}
            onPhaseChange={(weekStart, phase) => patchWeek(weekStart, { phase })}
            onTrainingDaysChange={updateTrainingDays}
            onRestDaysChange={updateRestDays}
            onNotesChange={(weekStart, notes) => patchWeek(weekStart, { notes })}
          />
        </Card>
      ) : (
        <View style={styles.cards}>
          {weeks.map((week, idx) => (
            <RoadmapWeekCard
              key={week.weekStart}
              week={week}
              computed={computed[idx]}
              onPhaseChange={(weekStart, phase) => patchWeek(weekStart, { phase })}
              onTrainingDaysChange={updateTrainingDays}
              onRestDaysChange={updateRestDays}
              onNotesChange={(weekStart, notes) => patchWeek(weekStart, { notes })}
            />
          ))}
        </View>
      )}

      {hint ? <MutedText error={hintError}>{hint}</MutedText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbarGrid: { gap: 10, marginTop: 12 },
  cards: { gap: 0 },
  loading: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    gap: 12,
  },
});

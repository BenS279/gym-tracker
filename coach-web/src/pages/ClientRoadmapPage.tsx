import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchClientCardioTargets,
  fetchClientCoachingRoadmap,
  fetchClientDayMeals,
  fetchClientDailyLog,
  fetchClientIngredients,
  saveClientCoachingRoadmap,
} from "../api";
import { PlanChangesApplyToggle } from "../components/roadmap/PlanChangesApplyToggle";
import { RoadmapTable } from "../components/roadmap/RoadmapTable";
import { RoadmapWeekCard } from "../components/roadmap/RoadmapWeekCard";
import {
  buildWeekList,
  cloneMacros,
  computeAll,
  defaultRoadmap,
  defaultWeekEntry,
  needsMealSnapshot,
  needsTargetsSnapshot,
  todayISO,
  weekHasStarted,
  type CardioTargets,
  type EntriesByDate,
  type Roadmap,
  type RoadmapPhase,
  type RoadmapWeekEntry,
} from "../lib/roadmap/coachingRoadmap";
import { apiIngredientToCatalogItem } from "../lib/nutrition/foodSearch";
import { dailyTotalsFromMeals, type IngredientCatalogItem, type MacroTotals } from "../lib/nutrition/mealMacros";
import {
  normalizePlanChangesApplyTo,
  resolvePlanChangesWeekStart,
  type PlanChangesApplyTo,
} from "../lib/roadmap/planChangesWeek";
import type { BodyweightUnit } from "../lib/roadmap/units";
import type { MealPlanDay } from "../lib/nutrition/mealPlanDay";

type Props = {
  clientId: string;
};

const BODYWEIGHT_UNIT: BodyweightUnit = "kg";

function useWideLayout() {
  const [wide, setWide] = useState(
    typeof window !== "undefined" ? window.innerWidth > 960 : false
  );
  useEffect(() => {
    const onResize = () => setWide(window.innerWidth > 960);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return wide;
}

export function ClientRoadmapPage({ clientId }: Props) {
  const showTable = useWideLayout();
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
    () => computeAll(weeks, roadmap, entriesByDate, startedByWeek, BODYWEIGHT_UNIT),
    [weeks, roadmap, entriesByDate, startedByWeek]
  );

  const saveRoadmap = useCallback(
    async (next: Roadmap, silent = false) => {
      if (savingRef.current) return false;
      savingRef.current = true;
      if (!silent) {
        setHint("Saving…");
        setHintError(false);
      }
      try {
        const data = await saveClientCoachingRoadmap(clientId, next);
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
    [clientId]
  );

  const scheduleSave = useCallback(
    (next: Roadmap) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        void saveRoadmap(next, false);
      }, 700);
    },
    [saveRoadmap]
  );

  const patchWeek = useCallback(
    (weekStart: string, patch: Partial<RoadmapWeekEntry>) => {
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
      const today = todayISO();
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

  const loadMealsTotals = async (day: MealPlanDay, catalog: IngredientCatalogItem[]) => {
    const res = await fetchClientDayMeals(clientId, day);
    const raw = res.meals;
    const totalsRaw = dailyTotalsFromMeals(
      Array.isArray(raw) ? raw : [],
      catalog
    );
    return totalsRaw.calories > 0 ? totalsRaw : null;
  };

  const load = useCallback(async () => {
    setLoading(true);
    setHint("Loading…");
    setHintError(false);
    try {
      const [roadmapRes, logRes, ingRes, targetsRes] = await Promise.all([
        fetchClientCoachingRoadmap(clientId),
        fetchClientDailyLog(clientId),
        fetchClientIngredients(clientId),
        fetchClientCardioTargets(clientId),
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

      const [trainingTotals, restTotals] = await Promise.all([
        loadMealsTotals("training", catalog),
        loadMealsTotals("rest", catalog),
      ]);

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
      setTodayIso(todayISO());
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load roadmap.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, [clientId, ensureSnapshots, saveRoadmap, syncCurrentWeekFromLive]);

  useEffect(() => {
    void load();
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

  const weekHandlers = {
    onPhaseChange: (weekStart: string, phase: RoadmapPhase) =>
      patchWeek(weekStart, { phase }),
    onTrainingDaysChange: updateTrainingDays,
    onRestDaysChange: updateRestDays,
    onNotesChange: (weekStart: string, notes: string) => patchWeek(weekStart, { notes }),
  };

  return (
    <div className="roadmap-page">
      <div className="panel roadmap-setup-panel">
        <div className="panel-body">
          <h2 className="roadmap-section-title">Plan setup</h2>
          <p className="we-muted">
            Weeks start every Monday. Bodyweight is the weekly average from Daily Check in
            (25–400 kg only). Training macros and steps/cardio targets only appear once a
            week has started.
          </p>
          {todayIso ? (
            <PlanChangesApplyToggle
              roadmapStartDate={roadmap.startDate}
              todayIso={todayIso}
              value={roadmap.planChangesApplyTo}
              onChange={updatePlanChangesApplyTo}
            />
          ) : null}
          <div className="roadmap-setup-grid">
            <label className="we-field-label">
              First Monday
              <input
                className="we-input"
                type="date"
                value={roadmap.startDate}
                onChange={(e) => updateStartDate(e.target.value)}
              />
            </label>
            <label className="we-field-label">
              Weeks to show
              <input
                className="we-input"
                type="number"
                min={4}
                max={104}
                value={roadmap.weekCount || 52}
                onChange={(e) => updateWeekCount(e.target.value)}
              />
            </label>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="roadmap-loading">
          <p className="muted">Loading roadmap…</p>
        </div>
      ) : showTable ? (
        <div className="panel">
          <div className="panel-body roadmap-table-panel">
            <RoadmapTable
              weeks={weeks}
              computed={computed}
              bodyweightUnit={BODYWEIGHT_UNIT}
              {...weekHandlers}
            />
          </div>
        </div>
      ) : (
        <div className="roadmap-cards">
          {weeks.map((week, idx) => (
            <RoadmapWeekCard
              key={week.weekStart}
              week={week}
              computed={computed[idx]}
              bodyweightUnit={BODYWEIGHT_UNIT}
              {...weekHandlers}
            />
          ))}
        </div>
      )}

      {hint ? <p className={hintError ? "error" : "muted"}>{hint}</p> : null}
    </div>
  );
}

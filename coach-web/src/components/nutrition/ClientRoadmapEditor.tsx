import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchClientCoachingRoadmap,
  saveClientCoachingRoadmap,
} from "../../api";
import {
  buildWeekList,
  defaultRoadmap,
  defaultWeekEntry,
  formatDateUk,
  monthNumber,
  PHASE_FAT,
  PHASE_GAIN,
  phaseSelectColors,
  type BuiltWeek,
  type Roadmap,
  type RoadmapPhase,
  type RoadmapWeekEntry,
} from "../../lib/nutrition/coachingRoadmap";
import { toISO } from "../../lib/nutrition/dates";
import {
  formatPlanChangesWeekUk,
  normalizePlanChangesApplyTo,
  type PlanChangesApplyTo,
} from "../../lib/nutrition/planChangesWeek";

type Props = {
  clientId: string;
};

function clampWeekDays(days: number) {
  return Math.min(7, Math.max(0, Math.round(days)));
}

export function ClientRoadmapEditor({ clientId }: Props) {
  const [roadmap, setRoadmap] = useState<Roadmap>(defaultRoadmap());
  const [loading, setLoading] = useState(true);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [visibleCount, setVisibleCount] = useState(16);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);

  const weeks = useMemo(() => buildWeekList(roadmap), [roadmap]);
  const todayIso = toISO(new Date());

  const load = useCallback(async () => {
    setLoading(true);
    setHint("");
    setHintError(false);
    try {
      const data = await fetchClientCoachingRoadmap(clientId);
      setRoadmap(data.roadmap ?? defaultRoadmap());
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load roadmap.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    void load();
  }, [load]);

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
        if (!silent) {
          setHint("Roadmap saved.");
          setHintError(false);
        }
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

  const patchRoadmap = useCallback(
    (updater: (prev: Roadmap) => Roadmap) => {
      setRoadmap((prev) => {
        const next = updater(prev);
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const patchWeek = useCallback(
    (weekStart: string, patch: Partial<RoadmapWeekEntry>) => {
      patchRoadmap((prev) => {
        const weeksMap = { ...prev.weeks };
        weeksMap[weekStart] = { ...(weeksMap[weekStart] || defaultWeekEntry()), ...patch };
        return { ...prev, weeks: weeksMap };
      });
    },
    [patchRoadmap]
  );

  const applyTo = normalizePlanChangesApplyTo(roadmap.planChangesApplyTo);

  if (loading) {
    return <p className="muted">Loading coaching roadmap…</p>;
  }

  const visibleWeeks = weeks.slice(0, visibleCount);

  return (
    <div className="nutrition-editor-app workout-editor-app nu-roadmap">
      <p className="we-muted">
        Weeks start every Monday. Meal and cardio snapshots are updated when you save meals or
        targets in the member app; coaches can set phase, training days, and notes here.
      </p>

      <div className="nu-roadmap-setup">
        <label className="we-field-label">
          Plan changes apply to
          <select
            className="we-input"
            value={applyTo}
            onChange={(e) =>
              patchRoadmap((prev) => ({
                ...prev,
                planChangesApplyTo: e.target.value as PlanChangesApplyTo,
              }))
            }
          >
            <option value="current_week">Current week (from {formatPlanChangesWeekUk(todayIso)})</option>
            <option value="next_week">Next week</option>
          </select>
        </label>
        <label className="we-field-label">
          First Monday
          <input
            className="we-input"
            type="date"
            value={roadmap.startDate}
            onChange={(e) =>
              patchRoadmap((prev) => ({ ...prev, startDate: e.target.value }))
            }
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
            onChange={(e) => {
              const n = Math.min(104, Math.max(4, Number(e.target.value) || 52));
              patchRoadmap((prev) => ({ ...prev, weekCount: n }));
            }}
          />
        </label>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => void saveRoadmap(roadmap, false)}
        >
          Save now
        </button>
      </div>

      {hint ? <p className={hintError ? "error" : "muted"}>{hint}</p> : null}

      <div className="nu-roadmap-weeks">
        {visibleWeeks.map((week) => (
          <RoadmapWeekEditor
            key={week.weekStart}
            week={week}
            onPhase={(phase) => patchWeek(week.weekStart, { phase })}
            onTrainingDays={(n) => patchWeek(week.weekStart, { trainingDays: clampWeekDays(n) })}
            onNotes={(notes) => patchWeek(week.weekStart, { notes })}
          />
        ))}
      </div>

      {visibleCount < weeks.length ? (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setVisibleCount((n) => Math.min(weeks.length, n + 16))}
        >
          Show more weeks ({visibleCount} of {weeks.length})
        </button>
      ) : null}
    </div>
  );
}

function RoadmapWeekEditor({
  week,
  onPhase,
  onTrainingDays,
  onNotes,
}: {
  week: BuiltWeek;
  onPhase: (phase: RoadmapPhase) => void;
  onTrainingDays: (n: number) => void;
  onNotes: (notes: string) => void;
}) {
  const restDays = 7 - week.trainingDays;
  const phaseStyle = phaseSelectColors(week.phase);
  const snap = week.mealSnapshot;

  return (
    <div className="nu-roadmap-week-card">
      <div className="nu-roadmap-week-head">
        <div>
          <strong>
            Week {week.weekNumber} · Month {monthNumber(week.weekNumber)}
          </strong>
          <p className="we-muted">Starts {formatDateUk(week.weekStart)}</p>
        </div>
        <select
          className="nu-phase-select"
          style={{
            backgroundColor: phaseStyle.backgroundColor,
            color: phaseStyle.color,
          }}
          value={week.phase}
          onChange={(e) => onPhase(e.target.value as RoadmapPhase)}
        >
          <option value={PHASE_FAT}>Fat loss</option>
          <option value={PHASE_GAIN}>Muscle gain</option>
        </select>
      </div>

      <div className="nu-roadmap-days-row">
        <label className="we-field-label">
          Training days
          <input
            className="we-input"
            type="number"
            min={0}
            max={7}
            value={week.trainingDays}
            onChange={(e) => onTrainingDays(Number(e.target.value))}
          />
        </label>
        <label className="we-field-label">
          Rest days
          <input
            className="we-input"
            type="number"
            min={0}
            max={7}
            value={restDays}
            onChange={(e) => onTrainingDays(7 - Number(e.target.value))}
          />
        </label>
      </div>

      {snap?.training ? (
        <p className="we-muted" style={{ fontSize: "0.8125rem" }}>
          Meal snapshot — training: {Math.round(snap.training.calories)} kcal · rest:{" "}
          {snap.rest ? `${Math.round(snap.rest.calories)} kcal` : "—"}
        </p>
      ) : null}

      <label className="we-field-label">
        Notes
        <textarea
          className="we-input"
          rows={2}
          value={week.notes}
          onChange={(e) => onNotes(e.target.value)}
          placeholder="Coach notes for this week"
        />
      </label>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import {
  fetchClientWorkoutPrograms,
  fetchClientWorkoutProgram,
  setClientActiveWorkoutProgram,
} from "../../api";
import type { ProgramDaySummary, WorkoutProgramSummary } from "../../types/workout";

type Props = {
  clientId: string;
  clientName: string;
  refreshKey: number;
  onEditDefault: (programId: number) => void;
  onCreateFirst: () => void;
};

export function ClientDefaultWorkoutSection({
  clientId,
  clientName,
  refreshKey,
  onEditDefault,
  onCreateFirst,
}: Props) {
  const [programs, setPrograms] = useState<WorkoutProgramSummary[]>([]);
  const [dayNames, setDayNames] = useState<ProgramDaySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [settingDefault, setSettingDefault] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { programs: list } = await fetchClientWorkoutPrograms(clientId);
      setPrograms(list);
      const active = list.find((p) => p.isActive);
      if (active) {
        const detail = await fetchClientWorkoutProgram(clientId, active.id);
        setDayNames(detail.days ?? []);
      } else {
        setDayNames([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load programs.");
      setPrograms([]);
      setDayNames([]);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const activeProgram = programs.find((p) => p.isActive) ?? null;
  const otherPrograms = programs.filter((p) => !p.isActive);

  async function makeDefault(programId: number) {
    setSettingDefault(true);
    try {
      await setClientActiveWorkoutProgram(clientId, programId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not set default.");
    } finally {
      setSettingDefault(false);
    }
  }

  return (
    <section className="programs-section programs-default-section panel">
      <div className="programs-section-header">
        <div>
          <h2 className="programs-section-title">Default workout plan</h2>
          <p className="programs-section-lead">
            This is what {clientName} opens when they tap <strong>Workouts</strong> in the app.
          </p>
        </div>
      </div>

      <div className="panel-body" style={{ paddingTop: 0 }}>
        {loading ? (
          <p className="muted">Loading…</p>
        ) : activeProgram ? (
          <div className="default-plan-hero">
            <div className="default-plan-hero-main">
              <span className="badge badge-success">Active for client</span>
              <h3 className="default-plan-name">{activeProgram.name}</h3>
              <p className="muted default-plan-meta">
                {activeProgram.dayCount} training day{activeProgram.dayCount === 1 ? "" : "s"}
              </p>
              {dayNames.length > 0 ? (
                <ol className="default-plan-day-list">
                  {dayNames.map((d, i) => (
                    <li key={d.id}>
                      <span className="default-plan-day-num">{i + 1}</span>
                      <span>
                        {d.name.trim() || (d.dayType === "rest" ? "Rest day" : `Day ${i + 1}`)}
                      </span>
                      <span className={`badge badge-sm${d.dayType === "rest" ? "" : " badge-success"}`}>
                        {d.dayType === "rest" ? "Rest" : "Workout"}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="muted">No days yet — edit the plan to add training days.</p>
              )}
            </div>
            <div className="default-plan-hero-actions">
              <button type="button" className="btn" onClick={() => onEditDefault(activeProgram.id)}>
                Edit this plan
              </button>
            </div>
          </div>
        ) : programs.length > 0 ? (
          <div className="default-plan-empty">
            <p>
              <strong>No default selected.</strong> Choose which plan {clientName} should follow on the
              home screen.
            </p>
            <ul className="default-plan-pick-list">
              {programs.map((p) => (
                <li key={p.id}>
                  <span>{p.name}</span>
                  <span className="muted">
                    {p.dayCount} day{p.dayCount === 1 ? "" : "s"}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={settingDefault}
                    onClick={() => void makeDefault(p.id)}
                  >
                    Set as default
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="default-plan-empty">
            <p>
              <strong>No workout plan yet.</strong> Create one below — it will become their default
              when you save it.
            </p>
            <button type="button" className="btn" onClick={onCreateFirst}>
              Create first plan
            </button>
          </div>
        )}

        {error ? <p className="error">{error}</p> : null}

        {activeProgram && otherPrograms.length > 0 ? (
          <details className="programs-other-default">
            <summary>Use a different plan as default</summary>
            <ul className="default-plan-pick-list">
              {otherPrograms.map((p) => (
                <li key={p.id}>
                  <span>{p.name}</span>
                  <span className="muted">{p.dayCount} days</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={settingDefault}
                    onClick={() => void makeDefault(p.id)}
                  >
                    Set as default
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </section>
  );
}

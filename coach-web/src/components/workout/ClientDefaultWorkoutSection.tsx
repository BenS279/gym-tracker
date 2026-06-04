import { useCallback, useEffect, useState } from "react";
import {
  fetchClientWorkoutPrograms,
  setClientActiveWorkoutProgram,
} from "../../api";
import type { WorkoutProgramSummary } from "../../types/workout";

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
}: Props) {
  const [programs, setPrograms] = useState<WorkoutProgramSummary[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [savedId, setSavedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setSavedMessage("");
    try {
      const { programs: list } = await fetchClientWorkoutPrograms(clientId);
      setPrograms(list);
      const active = list.find((p) => p.isActive);
      const id = active ? String(active.id) : "";
      setSelectedId(id);
      setSavedId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load programs.");
      setPrograms([]);
      setSelectedId("");
      setSavedId("");
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const hasChanges = selectedId !== savedId;
  const canSave =
    selectedId !== "" && hasChanges && !saving && !loading && programs.length > 0;

  async function saveDefault() {
    const programId = Math.trunc(Number(selectedId));
    if (!Number.isFinite(programId) || programId <= 0) return;
    setSaving(true);
    setError("");
    setSavedMessage("");
    try {
      await setClientActiveWorkoutProgram(clientId, programId);
      setSavedId(selectedId);
      setSavedMessage("Default workout plan saved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save default plan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="programs-section programs-default-section panel">
      <div className="programs-section-header">
        <div>
          <h2 className="programs-section-title">Default workout plan</h2>
          <p className="programs-section-lead">
            Choose which plan {clientName} opens when they tap <strong>Workouts</strong> in the app.
          </p>
        </div>
      </div>

      <div className="panel-body default-plan-selector-wrap">
        {loading ? (
          <p className="muted">Loading plans…</p>
        ) : programs.length === 0 ? (
          <p className="muted">No workout plans yet. Create one in the section below.</p>
        ) : (
          <div className="default-plan-selector">
            <div className="field" style={{ flex: 1, minWidth: 200, margin: 0 }}>
              <label htmlFor="default-workout-plan">Plan</label>
              <select
                id="default-workout-plan"
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setSavedMessage("");
                }}
              >
                <option value="">Select a plan…</option>
                {programs.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name} ({p.dayCount} day{p.dayCount === 1 ? "" : "s"})
                    {p.isActive ? " — current default" : ""}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn"
              disabled={!canSave}
              onClick={() => void saveDefault()}
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        )}

        {savedMessage ? <p className="success-text">{savedMessage}</p> : null}
        {error ? <p className="error">{error}</p> : null}
      </div>
    </section>
  );
}

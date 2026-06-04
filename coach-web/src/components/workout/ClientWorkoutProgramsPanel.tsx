import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  deleteClientWorkoutProgram,
  duplicateClientWorkoutProgram,
  fetchClientWorkoutPrograms,
  sortWorkoutPrograms,
} from "../../api";
import type { WorkoutProgramSummary } from "../../types/workout";

type Props = {
  clientId: string;
  showIntro?: boolean;
  activeProgramId?: number;
  onProgramsChanged?: () => void;
  onActiveProgramDeleted?: () => void;
  /** When set, open editor in-place (e.g. client Programs tab) instead of navigating away. */
  embedded?: boolean;
};

export function ClientWorkoutProgramsPanel({
  clientId,
  showIntro,
  activeProgramId,
  onProgramsChanged,
  onActiveProgramDeleted,
  embedded,
}: Props) {
  const navigate = useNavigate();
  const [, setSearchParams] = useSearchParams();
  const [programs, setPrograms] = useState<WorkoutProgramSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [duplicatingId, setDuplicatingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchClientWorkoutPrograms(clientId);
      setPrograms(sortWorkoutPrograms(data.programs));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load programs.");
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  const sortedPrograms = useMemo(() => sortWorkoutPrograms(programs), [programs]);

  const goToEditor = (programId?: number) => {
    if (embedded) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", "programs");
        if (programId && programId > 0) next.set("programId", String(programId));
        else next.delete("programId");
        return next;
      });
      return;
    }
    const base = `/clients/${clientId}/workout-plan`;
    const url = programId && programId > 0 ? `${base}?programId=${programId}` : base;
    navigate(url);
  };

  const remove = (p: WorkoutProgramSummary) => {
    if (!window.confirm(`Delete "${p.name}"? This workout plan and all of its days will be permanently removed.`)) {
      return;
    }
    void (async () => {
      try {
        await deleteClientWorkoutProgram(clientId, p.id);
        await load();
        onProgramsChanged?.();
        if (activeProgramId != null && p.id === activeProgramId) {
          onActiveProgramDeleted?.();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not delete.");
      }
    })();
  };

  const duplicate = (p: WorkoutProgramSummary) => {
    setDuplicatingId(p.id);
    setError("");
    void (async () => {
      try {
        const copy = await duplicateClientWorkoutProgram(clientId, p.id);
        await load();
        onProgramsChanged?.();
        goToEditor(copy.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not duplicate.");
      } finally {
        setDuplicatingId(null);
      }
    })();
  };

  const isCreating = activeProgramId == null || activeProgramId === 0;

  return (
    <div className="panel" style={{ marginBottom: "1.25rem" }}>
      <div className="panel-body">
        {showIntro ? (
          <>
            <h3 style={{ margin: "0 0 0.35rem", fontSize: "1rem" }}>Client workout programs</h3>
            <p className="muted" style={{ margin: "0 0 1rem", lineHeight: 1.5 }}>
              Switch between plans or duplicate one as a starting point. The default plan opens when
              they tap Workouts on the home screen — build or edit the plan in the section below.
            </p>
          </>
        ) : null}

        {loading ? (
          <p className="muted">Loading programs…</p>
        ) : sortedPrograms.length === 0 ? (
          <p className="muted">No programs yet. Save the program below to create the first plan.</p>
        ) : (
          <div className="workout-program-list">
            {sortedPrograms.map((p) => {
              const isEditing = activeProgramId != null && p.id === activeProgramId;
              const isDefault = p.isActive;
              const isDuplicating = duplicatingId === p.id;

              return (
                <div
                  key={p.id}
                  className={`workout-program-row${isDefault ? " is-default" : ""}${isEditing ? " is-editing" : ""}`}
                >
                  <div>
                    <div className="workout-program-row-title">
                      <strong>{p.name}</strong>
                      {isDefault ? <span className="badge badge-success">Default</span> : null}
                      {isEditing ? <span className="badge">Editing</span> : null}
                    </div>
                    <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem" }}>
                      {p.dayCount} day{p.dayCount === 1 ? "" : "s"}
                      {isDefault ? " · Opens from home screen" : ""}
                    </p>
                  </div>
                  <div className="workout-program-row-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={isDuplicating || isEditing}
                      onClick={() => goToEditor(p.id)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={isDuplicating || duplicatingId != null}
                      onClick={() => duplicate(p)}
                    >
                      {isDuplicating ? "Duplicating…" : "Duplicate"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--danger)" }}
                      disabled={isDuplicating}
                      onClick={() => remove(p)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <button type="button" className="btn btn-secondary" style={{ marginTop: "1rem" }} onClick={() => goToEditor()}>
          {isCreating ? "Start another program" : "New program"}
        </button>

        {error ? <p className="error">{error}</p> : null}
      </div>
    </div>
  );
}

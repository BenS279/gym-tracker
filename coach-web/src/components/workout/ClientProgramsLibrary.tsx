import { useCallback, useEffect, useState } from "react";
import {
  deleteClientWorkoutProgram,
  duplicateClientWorkoutProgram,
  fetchClientWorkoutPrograms,
  sortWorkoutPrograms,
} from "../../api";
import type { WorkoutProgramSummary } from "../../types/workout";

type Props = {
  clientId: string;
  refreshKey: number;
  editingProgramId: number | null;
  onEdit: (programId: number) => void;
  onCreate: () => void;
  onProgramsChanged: () => void;
};

export function ClientProgramsLibrary({
  clientId,
  refreshKey,
  editingProgramId,
  onEdit,
  onCreate,
  onProgramsChanged,
}: Props) {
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
  }, [load, refreshKey]);

  const count = programs.length;

  return (
    <section className="programs-section panel">
      <details className="programs-library-details" open={count <= 1}>
        <summary className="programs-library-summary">
          <span className="programs-section-title">All workout plans</span>
          <span className="muted programs-library-count">
            {loading ? "…" : `${count} plan${count === 1 ? "" : "s"}`}
          </span>
        </summary>

        <div className="panel-body programs-library-body">
          <p className="muted programs-section-lead">
            Duplicate an existing plan as a template, or create another program for phases and
            variations.
          </p>

          {loading ? (
            <p className="muted">Loading…</p>
          ) : count === 0 ? (
            <p className="muted">Plans you create will appear here.</p>
          ) : (
            <div className="workout-program-list">
              {programs.map((p) => {
                const isEditing = editingProgramId === p.id;
                const isDuplicating = duplicatingId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`workout-program-row${p.isActive ? " is-default" : ""}${isEditing ? " is-editing" : ""}`}
                  >
                    <div>
                      <div className="workout-program-row-title">
                        <strong>{p.name}</strong>
                        {p.isActive ? <span className="badge badge-success">Default</span> : null}
                        {isEditing ? <span className="badge">Editing below</span> : null}
                      </div>
                      <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem" }}>
                        {p.dayCount} day{p.dayCount === 1 ? "" : "s"}
                      </p>
                    </div>
                    <div className="workout-program-row-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isDuplicating || isEditing}
                        onClick={() => onEdit(p.id)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={isDuplicating || duplicatingId != null}
                        onClick={() => {
                          setDuplicatingId(p.id);
                          void duplicateClientWorkoutProgram(clientId, p.id)
                            .then((copy) => {
                              onProgramsChanged();
                              onEdit(copy.id);
                            })
                            .catch((err) =>
                              setError(err instanceof Error ? err.message : "Could not duplicate.")
                            )
                            .finally(() => setDuplicatingId(null));
                        }}
                      >
                        {isDuplicating ? "Duplicating…" : "Duplicate"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: "var(--danger)" }}
                        disabled={isDuplicating || p.isActive}
                        title={p.isActive ? "Set another plan as default before deleting" : undefined}
                        onClick={() => {
                          if (
                            !window.confirm(
                              `Delete "${p.name}"? This cannot be undone.`
                            )
                          ) {
                            return;
                          }
                          void deleteClientWorkoutProgram(clientId, p.id)
                            .then(() => {
                              onProgramsChanged();
                              void load();
                            })
                            .catch((err) =>
                              setError(err instanceof Error ? err.message : "Could not delete.")
                            );
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <button type="button" className="btn btn-secondary" onClick={onCreate}>
            + New workout plan
          </button>
          {error ? <p className="error">{error}</p> : null}
        </div>
      </details>
    </section>
  );
}

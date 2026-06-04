import { Link } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import {
  deleteClientWorkoutProgram,
  fetchClientWorkoutPrograms,
  setClientActiveWorkoutProgram,
} from "../api";
import type { WorkoutProgramSummary } from "../types/workout";

type Props = {
  clientId: string;
  clientName: string;
};

export function ClientProgramsPanel({ clientId, clientName }: Props) {
  const [programs, setPrograms] = useState<WorkoutProgramSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchClientWorkoutPrograms(clientId);
      setPrograms(data.programs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load programs.");
      setPrograms([]);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSetActive(programId: number) {
    setBusyId(programId);
    try {
      await setClientActiveWorkoutProgram(clientId, programId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not set active program.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(programId: number, name: string) {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    setBusyId(programId);
    try {
      await deleteClientWorkoutProgram(clientId, programId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete program.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <p className="muted" style={{ margin: 0 }}>
          Workout programs for {clientName}. Changes appear in their member app.
        </p>
        <Link to={`/clients/${clientId}/programs/new`} className="btn btn-sm">
          New program
        </Link>
      </div>

      {error ? <p className="error">{error}</p> : null}

      {loading ? (
        <p className="muted">Loading programs…</p>
      ) : programs.length === 0 ? (
        <div className="empty-state" style={{ padding: "2rem 0" }}>
          <p>No workout programs yet.</p>
          <Link to={`/clients/${clientId}/programs/new`} className="btn">
            Create first program
          </Link>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Program</th>
                <th>Days</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {programs.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td>{p.dayCount}</td>
                  <td>
                    {p.isActive ? (
                      <span className="badge badge-success">Active</span>
                    ) : (
                      <span className="muted">Inactive</span>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <Link
                      to={`/clients/${clientId}/programs/${p.id}/edit`}
                      className="btn btn-ghost btn-sm"
                    >
                      Edit
                    </Link>
                    {!p.isActive ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyId === p.id}
                        onClick={() => void handleSetActive(p.id)}
                      >
                        Set active
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--danger)" }}
                      disabled={busyId === p.id}
                      onClick={() => void handleDelete(p.id, p.name)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

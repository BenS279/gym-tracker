import { FormEvent, useCallback, useEffect, useState } from "react";
import { apiFetch } from "../api";

interface Exercise {
  id: number;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
}

interface Submission {
  id: number;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  defaultNotes: string | null;
  isBodyweight: boolean;
  submitterUsername?: string | null;
  submitterDisplayName?: string | null;
  createdAt: string;
}

const MUSCLE_GROUPS = [
  "chest",
  "back",
  "shoulders",
  "legs",
  "arms",
  "core",
  "full body",
  "other",
];

const emptyForm = {
  name: "",
  muscleGroup: "chest",
  equipment: "",
  defaultNotes: "",
  isBodyweight: false,
};

type Tab = "exercises" | "pending";

export function ExercisesPage() {
  const [tab, setTab] = useState<Tab>("exercises");
  const [items, setItems] = useState<Exercise[]>([]);
  const [pending, setPending] = useState<Submission[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadExercises = useCallback(async () => {
    const data = await apiFetch<{ exercises: Exercise[] }>("/exercises");
    setItems(data.exercises);
  }, []);

  const loadPending = useCallback(async () => {
    const data = await apiFetch<{ submissions: Submission[] }>(
      "/exercise-submissions?status=pending"
    );
    setPending(data.submissions);
  }, []);

  const load = useCallback(async () => {
    setError("");
    try {
      await Promise.all([loadExercises(), loadPending()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load.");
    }
  }, [loadExercises, loadPending]);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(item: Exercise) {
    setTab("exercises");
    setShowForm(true);
    setEditing(item);
    setForm({
      name: item.name,
      muscleGroup: item.muscleGroup,
      equipment: item.equipment ?? "",
      defaultNotes: item.defaultNotes ?? "",
      isBodyweight: item.isBodyweight,
    });
  }

  function startCreate() {
    setTab("exercises");
    setShowForm(true);
    setEditing(null);
    setForm(emptyForm);
  }

  function buildBody() {
    return {
      name: form.name.trim(),
      muscleGroup: form.muscleGroup,
      equipment: form.equipment.trim() || null,
      defaultNotes: form.defaultNotes.trim() || null,
      isBodyweight: form.isBodyweight,
    };
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    try {
      const body = buildBody();
      if (editing) {
        await apiFetch(`/exercises/${editing.id}`, { method: "PUT", body });
      } else {
        await apiFetch("/exercises", { method: "POST", body });
      }
      setEditing(null);
      setShowForm(false);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    }
  }

  async function onDelete(item: Exercise) {
    if (!confirm(`Delete "${item.name}" from the exercise database?`)) return;
    try {
      await apiFetch(`/exercises/${item.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function onApprove(sub: Submission) {
    setBusyId(sub.id);
    setError("");
    try {
      await apiFetch(`/exercise-submissions/${sub.id}/approve`, { method: "POST" });
      await load();
      setTab("exercises");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approve failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function onReject(sub: Submission) {
    const reason = prompt(`Reject "${sub.name}"? Optional reason:`) ?? "";
    if (reason === null) return;
    setBusyId(sub.id);
    setError("");
    try {
      await apiFetch(`/exercise-submissions/${sub.id}/reject`, {
        method: "POST",
        body: reason.trim() ? { reason: reason.trim() } : {},
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reject failed.");
    } finally {
      setBusyId(null);
    }
  }

  const filtered = items.filter((i) =>
    i.name.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <>
      <div className="page-header">
        <h1>Exercise database</h1>
        <button type="button" className="btn" onClick={startCreate}>
          Add exercise
        </button>
      </div>

      <p className="muted" style={{ marginBottom: "1rem" }}>
        Shared exercise catalog for all members. Members can submit missing exercises when building workout programs.
      </p>

      {error ? <p className="error">{error}</p> : null}

      <div className="tabs" style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        <button
          type="button"
          className={`btn${tab === "exercises" ? "" : " btn-secondary"}`}
          onClick={() => setTab("exercises")}
        >
          All exercises ({items.length})
        </button>
        <button
          type="button"
          className={`btn${tab === "pending" ? "" : " btn-secondary"}`}
          onClick={() => setTab("pending")}
        >
          Pending approval{pending.length > 0 ? ` (${pending.length})` : ""}
        </button>
      </div>

      {showForm && tab === "exercises" ? (
        <form className="card" onSubmit={onSave}>
          <h2>{editing ? `Edit: ${editing.name}` : "Add exercise to database"}</h2>
          <div className="field">
            <label>Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="field">
            <label>Muscle group</label>
            <select
              value={form.muscleGroup}
              onChange={(e) => setForm({ ...form, muscleGroup: e.target.value })}
            >
              {MUSCLE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Equipment</label>
            <input
              value={form.equipment}
              onChange={(e) => setForm({ ...form, equipment: e.target.value })}
              placeholder="e.g. barbell, cable"
            />
          </div>
          <div className="field">
            <label>Default notes</label>
            <input
              value={form.defaultNotes}
              onChange={(e) => setForm({ ...form, defaultNotes: e.target.value })}
              placeholder="Optional coaching cues"
            />
          </div>
          <div className="field" style={{ flexDirection: "row", alignItems: "center", gap: "0.5rem" }}>
            <input
              id="isBodyweight"
              type="checkbox"
              checked={form.isBodyweight}
              onChange={(e) => setForm({ ...form, isBodyweight: e.target.checked })}
            />
            <label htmlFor="isBodyweight" style={{ margin: 0 }}>
              Bodyweight exercise
            </label>
          </div>
          <button type="submit" className="btn">
            {editing ? "Save changes" : "Add to database"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginLeft: "0.5rem" }}
            onClick={() => {
              setEditing(null);
              setShowForm(false);
              setForm(emptyForm);
            }}
          >
            Cancel
          </button>
        </form>
      ) : null}

      {tab === "pending" ? (
        <div className="card">
          <h2>Pending member submissions</h2>
          {pending.length === 0 ? (
            <p className="muted">No exercises waiting for approval.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Muscle group</th>
                    <th>Equipment</th>
                    <th>Submitted by</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((sub) => (
                    <tr key={sub.id}>
                      <td>{sub.name}</td>
                      <td>{sub.muscleGroup}</td>
                      <td>{sub.equipment ?? "—"}</td>
                      <td>{sub.submitterDisplayName ?? sub.submitterUsername ?? "—"}</td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          disabled={busyId === sub.id}
                          onClick={() => void onApprove(sub)}
                        >
                          Approve
                        </button>{" "}
                        <button
                          type="button"
                          className="btn btn-danger"
                          disabled={busyId === sub.id}
                          onClick={() => void onReject(sub)}
                        >
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="field">
            <label>Filter</label>
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search exercises…"
            />
          </div>
          <p className="muted">{filtered.length} exercises</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Muscle group</th>
                  <th>Equipment</th>
                  <th>Bodyweight</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 200).map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.muscleGroup}</td>
                    <td>{item.equipment ?? "—"}</td>
                    <td>{item.isBodyweight ? "Yes" : "No"}</td>
                    <td>
                      <button type="button" className="btn btn-secondary" onClick={() => startEdit(item)}>
                        Edit
                      </button>{" "}
                      <button type="button" className="btn btn-danger" onClick={() => void onDelete(item)}>
                        Del
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > 200 ? (
            <p className="muted">Showing first 200 — narrow your filter.</p>
          ) : null}
        </div>
      )}
    </>
  );
}

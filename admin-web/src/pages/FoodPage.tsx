import { FormEvent, useCallback, useEffect, useState } from "react";
import { apiFetch } from "../api";

interface Ingredient {
  id: number;
  name: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  trackMode: string;
  gramsPerItem?: number | null;
  itemLabel?: string | null;
}

interface Submission {
  id: number;
  name: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  trackMode: string;
  gramsPerItem?: number | null;
  itemLabel?: string | null;
  submitterUsername?: string | null;
  submitterDisplayName?: string | null;
  createdAt: string;
}

const emptyForm = {
  name: "",
  kcalPer100g: "0",
  proteinPer100g: "0",
  carbsPer100g: "0",
  fatPer100g: "0",
  trackAsItem: false,
  gramsPerItem: "",
  itemLabel: "item",
};

type Tab = "foods" | "pending";

export function FoodPage() {
  const [tab, setTab] = useState<Tab>("foods");
  const [items, setItems] = useState<Ingredient[]>([]);
  const [pending, setPending] = useState<Submission[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadFoods = useCallback(async () => {
    const data = await apiFetch<{ ingredients: Ingredient[] }>("/ingredients");
    setItems(data.ingredients);
  }, []);

  const loadPending = useCallback(async () => {
    const data = await apiFetch<{ submissions: Submission[] }>(
      "/ingredient-submissions?status=pending"
    );
    setPending(data.submissions);
  }, []);

  const load = useCallback(async () => {
    setError("");
    const errors: string[] = [];
    try {
      await loadFoods();
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "Could not load foods.");
      setItems([]);
    }
    try {
      await loadPending();
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "Could not load pending submissions.");
      setPending([]);
    }
    if (errors.length) setError(errors.join(" "));
  }, [loadFoods, loadPending]);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(item: Ingredient) {
    setTab("foods");
    setShowForm(true);
    setEditing(item);
    setForm({
      name: item.name,
      kcalPer100g: String(item.kcalPer100g),
      proteinPer100g: String(item.proteinPer100g),
      carbsPer100g: String(item.carbsPer100g),
      fatPer100g: String(item.fatPer100g),
      trackAsItem: item.trackMode === "items",
      gramsPerItem: item.gramsPerItem != null ? String(item.gramsPerItem) : "",
      itemLabel: item.itemLabel ?? "item",
    });
  }

  function startCreate() {
    setTab("foods");
    setShowForm(true);
    setEditing(null);
    setForm(emptyForm);
  }

  function buildBody() {
    const trackMode = form.trackAsItem ? "items" : "grams";
    const body: Record<string, unknown> = {
      name: form.name.trim(),
      kcalPer100g: Number(form.kcalPer100g),
      proteinPer100g: Number(form.proteinPer100g),
      carbsPer100g: Number(form.carbsPer100g),
      fatPer100g: Number(form.fatPer100g),
      trackMode,
    };
    if (trackMode === "items") {
      const g = Number(form.gramsPerItem);
      if (!Number.isFinite(g) || g <= 0) {
        throw new Error("Grams per item is required when tracking by individual items.");
      }
      body.gramsPerItem = g;
      if (form.itemLabel.trim()) body.itemLabel = form.itemLabel.trim();
    }
    return body;
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    try {
      const body = buildBody();
      if (editing) {
        await apiFetch(`/ingredients/${editing.id}`, { method: "PUT", body });
      } else {
        await apiFetch("/ingredients", { method: "POST", body });
      }
      setEditing(null);
      setShowForm(false);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    }
  }

  async function onDelete(item: Ingredient) {
    if (!confirm(`Delete "${item.name}" from the food database?`)) return;
    try {
      await apiFetch(`/ingredients/${item.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function onApprove(sub: Submission) {
    setBusyId(sub.id);
    setError("");
    try {
      await apiFetch(`/ingredient-submissions/${sub.id}/approve`, { method: "POST" });
      await load();
      setTab("foods");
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
      await apiFetch(`/ingredient-submissions/${sub.id}/reject`, {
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
        <h1>Food database</h1>
        <button type="button" className="btn" onClick={startCreate}>
          Add food
        </button>
      </div>

      <p className="muted" style={{ marginBottom: "1rem" }}>
        All meal searches use this database only. Members can submit missing foods for your approval.
      </p>

      {error ? <p className="error">{error}</p> : null}

      <div className="tabs" style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        <button
          type="button"
          className={`btn${tab === "foods" ? "" : " btn-secondary"}`}
          onClick={() => setTab("foods")}
        >
          All foods ({items.length})
        </button>
        <button
          type="button"
          className={`btn${tab === "pending" ? "" : " btn-secondary"}`}
          onClick={() => setTab("pending")}
        >
          Pending approval{pending.length > 0 ? ` (${pending.length})` : ""}
        </button>
      </div>

      {showForm && tab === "foods" ? (
        <form className="card" onSubmit={onSave}>
          <h2>{editing ? `Edit: ${editing.name}` : "Add food to database"}</h2>
          <div className="field">
            <label>Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="stats-grid">
            <div className="field">
              <label>Kcal per 100g</label>
              <input
                value={form.kcalPer100g}
                onChange={(e) => setForm({ ...form, kcalPer100g: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Protein (g)</label>
              <input
                value={form.proteinPer100g}
                onChange={(e) => setForm({ ...form, proteinPer100g: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Carbs (g)</label>
              <input
                value={form.carbsPer100g}
                onChange={(e) => setForm({ ...form, carbsPer100g: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Fat (g)</label>
              <input
                value={form.fatPer100g}
                onChange={(e) => setForm({ ...form, fatPer100g: e.target.value })}
              />
            </div>
          </div>

          <div className="field" style={{ flexDirection: "row", alignItems: "center", gap: "0.5rem" }}>
            <input
              id="trackAsItem"
              type="checkbox"
              checked={form.trackAsItem}
              onChange={(e) => setForm({ ...form, trackAsItem: e.target.checked })}
            />
            <label htmlFor="trackAsItem" style={{ margin: 0 }}>
              Track as individual items (e.g. 1 bar, 1 cake) — not by weighing grams
            </label>
          </div>

          {form.trackAsItem ? (
            <div className="stats-grid">
              <div className="field">
                <label>Grams per item</label>
                <input
                  value={form.gramsPerItem}
                  onChange={(e) => setForm({ ...form, gramsPerItem: e.target.value })}
                  placeholder="e.g. 150"
                  required
                />
              </div>
              <div className="field">
                <label>Item label</label>
                <input
                  value={form.itemLabel}
                  onChange={(e) => setForm({ ...form, itemLabel: e.target.value })}
                  placeholder="bar, cake, slice…"
                />
              </div>
            </div>
          ) : (
            <p className="muted">This food will be logged by grams (macros per 100g).</p>
          )}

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
            <p className="muted">No foods waiting for approval.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Macros (per 100g)</th>
                    <th>Serving</th>
                    <th>Submitted by</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((sub) => (
                    <tr key={sub.id}>
                      <td>{sub.name}</td>
                      <td>
                        {sub.kcalPer100g} kcal · P {sub.proteinPer100g} · C {sub.carbsPer100g} · F{" "}
                        {sub.fatPer100g}
                      </td>
                      <td>
                        {sub.trackMode === "items"
                          ? `Per item${sub.gramsPerItem ? ` (~${sub.gramsPerItem}g)` : ""}`
                          : "Per 100g"}
                      </td>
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
              placeholder="Search foods…"
            />
          </div>
          <p className="muted">{filtered.length} foods</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Kcal</th>
                  <th>P/C/F</th>
                  <th>Serving</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 200).map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.kcalPer100g}</td>
                    <td>
                      {item.proteinPer100g}/{item.carbsPer100g}/{item.fatPer100g}
                    </td>
                    <td>{item.trackMode === "items" ? "Per item" : "Per 100g"}</td>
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

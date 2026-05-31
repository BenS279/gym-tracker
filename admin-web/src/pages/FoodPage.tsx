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

const emptyForm = {
  name: "",
  kcalPer100g: "0",
  proteinPer100g: "0",
  carbsPer100g: "0",
  fatPer100g: "0",
  trackMode: "grams",
};

export function FoodPage() {
  const [items, setItems] = useState<Ingredient[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [importCode, setImportCode] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await apiFetch<{ ingredients: Ingredient[] }>("/ingredients");
      setItems(data.ingredients);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load foods.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startEdit(item: Ingredient) {
    setShowForm(true);
    setEditing(item);
    setForm({
      name: item.name,
      kcalPer100g: String(item.kcalPer100g),
      proteinPer100g: String(item.proteinPer100g),
      carbsPer100g: String(item.carbsPer100g),
      fatPer100g: String(item.fatPer100g),
      trackMode: item.trackMode,
    });
  }

  function startCreate() {
    setShowForm(true);
    setEditing(null);
    setForm(emptyForm);
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const body = {
      name: form.name.trim(),
      kcalPer100g: Number(form.kcalPer100g),
      proteinPer100g: Number(form.proteinPer100g),
      carbsPer100g: Number(form.carbsPer100g),
      fatPer100g: Number(form.fatPer100g),
      trackMode: form.trackMode,
    };
    try {
      if (editing) {
        await apiFetch(`/ingredients/${editing.id}`, { method: "PUT", body });
      } else {
        await apiFetch("/ingredients", { method: "POST", body });
      }
      setEditing(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    }
  }

  async function onDelete(item: Ingredient) {
    if (!confirm(`Delete "${item.name}" from the global catalog?`)) return;
    try {
      await apiFetch(`/ingredients/${item.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function onImport(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/ingredients/import", {
        method: "POST",
        body: { foodCode: importCode.trim() },
      });
      setImportCode("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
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
      {error ? <p className="error">{error}</p> : null}

      <form className="card" onSubmit={onImport}>
        <h2>Import from UK register</h2>
        <div className="field">
          <label>Food code</label>
          <input value={importCode} onChange={(e) => setImportCode(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-secondary">
          Import
        </button>
      </form>

      {showForm ? (
        <form className="card" onSubmit={onSave}>
          <h2>{editing ? `Edit: ${editing.name}` : "New food"}</h2>
          <div className="field">
            <label>Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="stats-grid">
            <div className="field">
              <label>Kcal / 100g</label>
              <input value={form.kcalPer100g} onChange={(e) => setForm({ ...form, kcalPer100g: e.target.value })} />
            </div>
            <div className="field">
              <label>Protein</label>
              <input value={form.proteinPer100g} onChange={(e) => setForm({ ...form, proteinPer100g: e.target.value })} />
            </div>
            <div className="field">
              <label>Carbs</label>
              <input value={form.carbsPer100g} onChange={(e) => setForm({ ...form, carbsPer100g: e.target.value })} />
            </div>
            <div className="field">
              <label>Fat</label>
              <input value={form.fatPer100g} onChange={(e) => setForm({ ...form, fatPer100g: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn">
            {editing ? "Update" : "Add"}
          </button>
          {editing ? (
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
          ) : null}
        </form>
      ) : null}

      <div className="card">
        <div className="field">
          <label>Filter</label>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search foods…" />
        </div>
        <p className="muted">{filtered.length} foods</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Kcal</th>
                <th>P/C/F</th>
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
                  <td>
                    <button type="button" className="btn btn-secondary" onClick={() => startEdit(item)}>
                      Edit
                    </button>{" "}
                    <button type="button" className="btn btn-danger" onClick={() => onDelete(item)}>
                      Del
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > 200 ? <p className="muted">Showing first 200 — narrow your filter.</p> : null}
      </div>
    </>
  );
}

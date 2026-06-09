import { useCallback, useEffect, useState } from "react";
import {
  fetchClientSupplements,
  getToken,
  saveClientSupplements,
} from "../../api";

interface Supplement {
  name: string;
  dosage: string;
  whenToTake: string;
}

interface ClientSupplementsEditorProps {
  clientId: string;
}

function normalizeSupplements(raw: unknown): Supplement[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => ({
    name: String((item as Supplement)?.name || "").trim(),
    dosage: String((item as Supplement)?.dosage || "").trim(),
    whenToTake: String((item as Supplement)?.whenToTake || "").trim(),
  }));
}

export function ClientSupplementsEditor({ clientId }: ClientSupplementsEditorProps) {
  const [items, setItems] = useState<Supplement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    setError("");
    try {
      const data = await fetchClientSupplements(clientId);
      setItems(normalizeSupplements(data.supplements));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load supplements.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  function updateItem(index: number, patch: Partial<Supplement>) {
    setItems((prev) => {
      const next = prev.slice();
      next[index] = { ...next[index], ...patch };
      return next;
    });
  }

  function addItem() {
    setItems((prev) => [...prev, { name: "", dosage: "", whenToTake: "" }]);
  }

  function deleteItem(index: number) {
    const label = items[index]?.name?.trim() || "this supplement";
    if (!confirm(`Delete ${label}?`)) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function save() {
    if (!getToken()) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const cleaned = items
        .map((s) => ({
          name: s.name.trim(),
          dosage: s.dosage.trim(),
          whenToTake: s.whenToTake.trim(),
        }))
        .filter((s) => s.name);
      const data = await saveClientSupplements(clientId, cleaned);
      setItems(normalizeSupplements(data.supplements));
      setMessage("Supplements saved. The client will see these on their Supplements page.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save supplements.");
    } finally {
      setSaving(false);
    }
  }

  if (!getToken()) {
    return (
      <p className="muted" style={{ fontSize: "0.875rem" }}>
        Sign in to edit supplements.
      </p>
    );
  }

  if (loading) {
    return <p className="muted">Loading supplements…</p>;
  }

  return (
    <div>
      <p className="muted" style={{ fontSize: "0.8125rem", margin: "0 0 1rem" }}>
        Supplement list shown on the client&apos;s Supplements page. Changes are recorded on their
        coaching roadmap.
      </p>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        <button type="button" className="btn btn-secondary" onClick={addItem}>
          Add supplement
        </button>
        <button type="button" className="btn" onClick={() => void save()} disabled={saving}>
          {saving ? "Saving…" : "Save supplements"}
        </button>
      </div>

      {items.length === 0 ? (
        <p className="muted">No supplements yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Supplement</th>
                <th>Dosage</th>
                <th>When to take</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={idx}>
                  <td>
                    <input
                      className="input"
                      value={item.name}
                      placeholder="Name"
                      onChange={(e) => updateItem(idx, { name: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      value={item.dosage}
                      placeholder="Dosage"
                      onChange={(e) => updateItem(idx, { dosage: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      value={item.whenToTake}
                      placeholder="When to take"
                      onChange={(e) => updateItem(idx, { whenToTake: e.target.value })}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => deleteItem(idx)}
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

      {message ? <p className="muted" style={{ marginTop: "0.75rem" }}>{message}</p> : null}
      {error ? <p className="error" style={{ marginTop: "0.75rem" }}>{error}</p> : null}
    </div>
  );
}

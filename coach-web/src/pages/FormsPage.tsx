import { useCallback, useEffect, useState } from "react";
import { fetchClients } from "../api";
import { DailyCheckInFormEditor } from "../components/forms/DailyCheckInFormEditor";
import { WeeklyCheckInFormPanel } from "../components/forms/WeeklyCheckInFormPanel";
import type { CoachClient } from "../types/coach";

export function FormsPage() {
  const [clients, setClients] = useState<CoachClient[]>([]);
  const [clientId, setClientId] = useState("");
  const [formType, setFormType] = useState<"daily" | "weekly">("daily");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchClients();
      setClients(res.clients);
      setClientId((prev) => {
        if (prev && res.clients.some((c) => c.id === prev)) return prev;
        return res.clients[0]?.id ?? "";
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load clients.");
      setClients([]);
      setClientId("");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = clients.find((c) => c.id === clientId) ?? null;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Check-in forms</h1>
          <p>Configure daily and weekly check-in fields for each client</p>
        </div>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="panel" style={{ marginBottom: "1.25rem" }}>
        <div className="panel-body" style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "flex-end" }}>
          <div className="field" style={{ minWidth: 220, flex: "1 1 220px", margin: 0 }}>
            <label htmlFor="forms-client">Client</label>
            {loading ? (
              <p className="muted" style={{ margin: 0 }}>
                Loading clients…
              </p>
            ) : clients.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                Add a client to configure check-in forms.
              </p>
            ) : (
              <select
                id="forms-client"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName} (@{c.username})
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="tabs" role="tablist" style={{ margin: 0 }}>
            <button
              type="button"
              role="tab"
              className={`tab${formType === "daily" ? " active" : ""}`}
              onClick={() => setFormType("daily")}
            >
              Daily check-in
            </button>
            <button
              type="button"
              role="tab"
              className={`tab${formType === "weekly" ? " active" : ""}`}
              onClick={() => setFormType("weekly")}
            >
              Weekly check-in
            </button>
          </div>
        </div>
      </div>

      {!loading && clients.length === 0 ? (
        <div className="empty-state">No clients on your roster yet.</div>
      ) : formType === "daily" && selected ? (
        <DailyCheckInFormEditor clientId={selected.id} clientName={selected.displayName} />
      ) : formType === "weekly" ? (
        <WeeklyCheckInFormPanel />
      ) : null}
    </>
  );
}

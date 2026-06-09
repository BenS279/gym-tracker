import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchClients } from "../api";
import { Avatar } from "../components/Avatar";
import { AddClientModal } from "../components/AddClientModal";
import { avatarHueFromId } from "../lib/avatarHue";
import type { CoachClient } from "../types/coach";

export function ClientsPage() {
  const [params] = useSearchParams();
  const filter = params.get("filter");
  const [clients, setClients] = useState<CoachClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchClients({ attention: filter === "attention" });
      setClients(data.clients);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load clients.");
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onRefresh = () => void load();
    window.addEventListener("coach-clients-refresh", onRefresh);
    return () => window.removeEventListener("coach-clients-refresh", onRefresh);
  }, [load]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Clients</h1>
          <p>
            {loading
              ? "Loading…"
              : `${clients.length} client${clients.length === 1 ? "" : "s"} ${
                  filter === "attention" ? "needing attention" : "on your roster"
                }`}
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setAddOpen(true)}>
          Add client
        </button>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="panel">
        {loading ? (
          <div className="empty-state">Loading clients…</div>
        ) : clients.length === 0 ? (
          <div className="empty-state">
            <p>No clients yet.</p>
            <button type="button" className="btn btn-secondary" onClick={() => setAddOpen(true)}>
              Add your first client
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Status</th>
                  <th>Last check-in</th>
                  <th>Last active</th>
                  <th>Adherence (7d)</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="client-cell">
                        <Avatar name={c.displayName} hue={avatarHueFromId(c.id)} size="sm" />
                        <div>
                          <strong>{c.displayName}</strong>
                          <div className="muted" style={{ fontSize: "0.8125rem" }}>
                            @{c.username}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${c.linkStatus === "active" ? "success" : "muted"}`}
                      >
                        {c.linkStatus}
                      </span>
                      {c.coachManagesPlans ? (
                        <span className="badge muted" style={{ marginLeft: 6 }}>
                          plans locked
                        </span>
                      ) : null}
                    </td>
                    <td>{c.lastCheckInLabel}</td>
                    <td>{c.lastActiveLabel}</td>
                    <td>
                      <div className="progress-bar" style={{ maxWidth: 100 }}>
                        <span style={{ width: `${c.adherencePercent}%` }} />
                      </div>
                      <span className="muted" style={{ fontSize: "0.75rem" }}>
                        {c.adherencePercent}%
                      </span>
                    </td>
                    <td>
                      <Link to={`/clients/${c.id}`} className="btn btn-secondary btn-sm">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AddClientModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={() => void load()}
      />
    </>
  );
}

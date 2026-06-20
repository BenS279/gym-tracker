import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchClients, updateClientLinkStatus } from "../api";
import { useAuth } from "../auth";
import { Avatar } from "../components/Avatar";
import { AddClientModal } from "../components/AddClientModal";
import { avatarHueFromId } from "../lib/avatarHue";
import type { CoachClient } from "../types/coach";

function ClientTable({
  clients,
  showOpen,
  onReactivate,
  reactivatingId,
  selfClientId,
}: {
  clients: CoachClient[];
  showOpen?: boolean;
  onReactivate?: (clientId: string) => void;
  reactivatingId?: string;
  selfClientId?: string | null;
}) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Client</th>
            <th>Status</th>
            {showOpen !== false ? (
              <>
                <th>Last check-in</th>
                <th>Last active</th>
                <th>Adherence (7d)</th>
              </>
            ) : (
              <th>On roster since</th>
            )}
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
                    <strong>
                      {c.displayName}
                      {selfClientId && c.id === selfClientId ? (
                        <span className="badge muted" style={{ marginLeft: 6 }}>
                          you
                        </span>
                      ) : null}
                    </strong>
                    <div className="muted" style={{ fontSize: "0.8125rem" }}>
                      @{c.username}
                    </div>
                  </div>
                </div>
              </td>
              <td>
                <span className={`badge ${c.linkStatus === "active" ? "success" : "muted"}`}>
                  {c.linkStatus}
                </span>
                {c.coachManagesPlans && c.linkStatus === "active" ? (
                  <span className="badge muted" style={{ marginLeft: 6 }}>
                    plans locked
                  </span>
                ) : null}
              </td>
              {showOpen !== false ? (
                <>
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
                </>
              ) : (
                <td>{new Date(c.assignedAt).toLocaleDateString()}</td>
              )}
              <td>
                {showOpen !== false ? (
                  <Link to={`/clients/${c.id}`} className="btn btn-secondary btn-sm">
                    Open
                  </Link>
                ) : onReactivate ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={reactivatingId === c.id}
                    onClick={() => onReactivate(c.id)}
                  >
                    {reactivatingId === c.id ? "Reactivating…" : "Reactivate"}
                  </button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ClientsPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const filter = params.get("filter");
  const query = params.get("q")?.trim() ?? "";
  const [clients, setClients] = useState<CoachClient[]>([]);
  const [pausedClients, setPausedClients] = useState<CoachClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [reactivatingId, setReactivatingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const search = query || undefined;
      const [activeData, pausedData] = await Promise.all([
        fetchClients({ attention: filter === "attention", q: search }),
        filter === "attention"
          ? Promise.resolve({ clients: [] as CoachClient[] })
          : fetchClients({ status: "paused", q: search }),
      ]);
      setClients(activeData.clients);
      setPausedClients(pausedData.clients);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load clients.");
      setClients([]);
      setPausedClients([]);
    } finally {
      setLoading(false);
    }
  }, [filter, query]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onRefresh = () => void load();
    window.addEventListener("coach-clients-refresh", onRefresh);
    return () => window.removeEventListener("coach-clients-refresh", onRefresh);
  }, [load]);

  async function reactivateClient(clientId: string) {
    setReactivatingId(clientId);
    setError("");
    try {
      await updateClientLinkStatus(clientId, "active");
      window.dispatchEvent(new CustomEvent("coach-clients-refresh"));
      window.dispatchEvent(new CustomEvent("coach-dashboard-refresh"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reactivate client.");
    } finally {
      setReactivatingId("");
    }
  }

  const rosterLabel = query
    ? `matching “${query}”`
    : filter === "attention"
      ? "needing attention"
      : "on your roster";

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Clients</h1>
          <p>
            {loading
              ? "Loading…"
              : `${clients.length} active client${clients.length === 1 ? "" : "s"} ${rosterLabel}${
                  pausedClients.length > 0 && filter !== "attention"
                    ? ` · ${pausedClients.length} paused`
                    : ""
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
            <p>{query ? "No active clients match your search." : "No active clients yet."}</p>
            {!query ? (
              <button type="button" className="btn btn-secondary" onClick={() => setAddOpen(true)}>
                Add your first client
              </button>
            ) : null}
          </div>
        ) : (
          <ClientTable clients={clients} selfClientId={user?.id ?? null} />
        )}
      </div>

      {!loading && filter !== "attention" ? (
        <div className="panel" style={{ marginTop: "1.25rem" }}>
          <div className="panel-header">
            <div>
              <h2>Paused clients</h2>
              <p className="muted" style={{ margin: "0.35rem 0 0", fontSize: "0.875rem" }}>
                Paused clients stay linked but are hidden from active coaching until reactivated.
              </p>
            </div>
          </div>
          {pausedClients.length === 0 ? (
            <div className="empty-state" style={{ padding: "1.5rem" }}>
              {query ? "No paused clients match your search." : "No paused clients."}
            </div>
          ) : (
            <ClientTable
              clients={pausedClients}
              showOpen={false}
              onReactivate={reactivateClient}
              reactivatingId={reactivatingId}
              selfClientId={user?.id ?? null}
            />
          )}
        </div>
      ) : null}

      <AddClientModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={() => void load()}
      />
    </>
  );
}

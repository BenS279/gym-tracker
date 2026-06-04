import { Link } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { fetchClients } from "../api";
import { Avatar } from "../components/Avatar";
import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { avatarHueFromId } from "../lib/avatarHue";
import type { CoachClient } from "../types/coach";

export function ProgramsPage() {
  const [clients, setClients] = useState<CoachClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchClients();
      setClients(data.clients);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load clients.");
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const withProgram = clients.filter((c) => c.activeProgramName);
  const withoutProgram = clients.filter((c) => !c.activeProgramName);

  return (
    <>
      <PlaceholderBanner />

      <div className="page-header">
        <div>
          <h1>Workout programs</h1>
          <p>Manage each client&apos;s workout programs from their profile</p>
        </div>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="stats-row" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        <div className="stat-card">
          <div className="label">Clients</div>
          <div className="value">{loading ? "…" : clients.length}</div>
        </div>
        <div className="stat-card">
          <div className="label">With active program</div>
          <div className="value">{loading ? "…" : withProgram.length}</div>
        </div>
        <div className="stat-card">
          <div className="label">No program set</div>
          <div className="value">{loading ? "…" : withoutProgram.length}</div>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: "1.25rem" }}>
        <div className="panel-header">
          <h2>Program templates</h2>
        </div>
        <div className="panel-body">
          <p className="muted">Shared templates — coming in a later phase.</p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Client programs</h2>
        </div>
        {loading ? (
          <div className="empty-state">Loading…</div>
        ) : clients.length === 0 ? (
          <div className="empty-state">
            <p>No clients yet.</p>
            <Link to="/clients" className="btn">
              Add a client
            </Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Active program</th>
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
                        <strong>{c.displayName}</strong>
                      </div>
                    </td>
                    <td>{c.activeProgramName ?? <span className="muted">None</span>}</td>
                    <td>{c.adherencePercent}%</td>
                    <td>
                      <Link
                        to={`/clients/${c.id}?tab=programs`}
                        className="btn btn-ghost btn-sm"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

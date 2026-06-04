import { Link, useParams } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { fetchClient } from "../api";
import { Avatar } from "../components/Avatar";
import { PlanControlToggle } from "../components/PlanControlToggle";
import { avatarHueFromId } from "../lib/avatarHue";
import type { CoachClient } from "../types/coach";

const TABS = ["Overview", "Check-ins", "Programs", "Nutrition", "App settings", "Messages"] as const;

export function ClientDetailPage() {
  const { id } = useParams();
  const [client, setClient] = useState<CoachClient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const data = await fetchClient(id);
      setClient(data.client);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load client.");
      setClient(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <div className="empty-state">Loading client…</div>;
  }

  if (error || !client) {
    return (
      <div className="empty-state">
        <p className="error">{error || "Client not found."}</p>
        <Link to="/clients">Back to clients</Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <Avatar name={client.displayName} hue={avatarHueFromId(client.id)} size="lg" />
          <div>
            <h1>{client.displayName}</h1>
            <p className="muted">@{client.username}</p>
            <p className="muted" style={{ fontSize: "0.8125rem" }}>
              Client ID: {client.id}
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <Link to="/messaging" className="btn btn-secondary">
            Message
          </Link>
          <Link to="/check-ins" className="btn">
            Review check-ins
          </Link>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            className={`tab${tab === t ? " active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="panel">
        <div className="panel-body">
          {tab === "Overview" && (
            <div className="metrics-mini-grid">
              <div className="metric-mini">
                <div className="label">7-day adherence</div>
                <div className="value">{client.adherencePercent}%</div>
              </div>
              <div className="metric-mini">
                <div className="label">Last check-in</div>
                <div className="value" style={{ fontSize: "1rem" }}>
                  {client.lastCheckInLabel}
                </div>
              </div>
              <div className="metric-mini">
                <div className="label">Active program</div>
                <div className="value" style={{ fontSize: "1rem" }}>
                  {client.activeProgramName ?? "None set"}
                </div>
              </div>
              <div className="metric-mini">
                <div className="label">Link status</div>
                <div className="value" style={{ fontSize: "1rem" }}>
                  {client.linkStatus}
                </div>
              </div>
            </div>
          )}
          {tab === "Check-ins" && (
            <p className="muted">Check-in review queue — coming in a later phase.</p>
          )}
          {tab === "Programs" && (
            <p className="muted">Workout program editor for {client.displayName} — Phase B.</p>
          )}
          {tab === "Nutrition" && (
            <p className="muted">Nutrition and roadmap editing — coming soon.</p>
          )}
          {tab === "App settings" && (
            <>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "0.95rem" }}>Plan editing</h3>
              <PlanControlToggle clientId={client.id} />
            </>
          )}
          {tab === "Messages" && (
            <p className="muted">
              <Link to="/messaging">Open messaging</Link> to chat with {client.displayName}.
            </p>
          )}
        </div>
      </div>
    </>
  );
}

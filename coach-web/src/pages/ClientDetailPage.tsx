import { Link, useParams, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { fetchClient } from "../api";
import { Avatar } from "../components/Avatar";
import { ClientNutritionPanel } from "../components/nutrition/ClientNutritionPanel";
import { ClientRoadmapPage } from "./ClientRoadmapPage";
import { ClientWorkoutPlanPage } from "./ClientWorkoutPlanPage";
import { PlanControlToggle } from "../components/PlanControlToggle";
import { avatarHueFromId } from "../lib/avatarHue";
import type { CoachClient } from "../types/coach";

const TABS = [
  "Overview",
  "Check-ins",
  "Programs",
  "Nutrition",
  "Roadmap",
  "App settings",
  "Messages",
] as const;

const TAB_FROM_QUERY: Record<string, (typeof TABS)[number]> = {
  programs: "Programs",
  nutrition: "Nutrition",
  roadmap: "Roadmap",
  settings: "App settings",
  messages: "Messages",
  checkins: "Check-ins",
};

export function ClientDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [client, setClient] = useState<CoachClient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const tabParam = searchParams.get("tab") ?? "";
  const [tab, setTab] = useState<(typeof TABS)[number]>(
    TAB_FROM_QUERY[tabParam] ?? "Overview"
  );

  useEffect(() => {
    const next = TAB_FROM_QUERY[tabParam];
    if (next) setTab(next);
  }, [tabParam]);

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
            onClick={() => {
              setTab(t);
              if (t === "Programs") {
                setSearchParams({ tab: "programs" });
              } else if (t === "Nutrition") {
                setSearchParams({ tab: "nutrition" });
              } else if (t === "Roadmap") {
                setSearchParams({ tab: "roadmap" });
              } else if (tabParam) {
                setSearchParams({});
              }
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Programs" ? (
        <ClientWorkoutPlanPage clientId={client.id} embedded />
      ) : tab === "Nutrition" ? (
        <ClientNutritionPanel clientId={client.id} />
      ) : tab === "Roadmap" ? (
        <ClientRoadmapPage clientId={client.id} />
      ) : (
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
      )}
    </>
  );
}

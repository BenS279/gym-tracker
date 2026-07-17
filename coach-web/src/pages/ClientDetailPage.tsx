import { Link, useParams, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { fetchClient } from "../api";
import { Avatar } from "../components/Avatar";
import { ClientNutritionPanel } from "../components/nutrition/ClientNutritionPanel";
import { ClientSupplementsEditor } from "../components/nutrition/ClientSupplementsEditor";
import { ClientRoadmapPage } from "./ClientRoadmapPage";
import { ClientWorkoutPlanPage } from "./ClientWorkoutPlanPage";
import { ClientCheckInsPanel } from "../components/checkins/ClientCheckInsPanel";
import { ClientWeeklyCheckInsPanel } from "../components/checkins/ClientWeeklyCheckInsPanel";
import { ClientOverviewPanel } from "../components/overview/ClientOverviewPanel";
import { ClientCardioTargetsEditor } from "../components/settings/ClientCardioTargetsEditor";
import { ClientCheckInRemindersEditor } from "../components/settings/ClientCheckInRemindersEditor";
import { PlanControlToggle } from "../components/PlanControlToggle";
import { useAuth } from "../auth";
import { avatarHueFromId } from "../lib/avatarHue";
import type { CoachClient } from "../types/coach";

const TABS = [
  "Overview",
  "Check-ins",
  "Weekly check-ins",
  "Programs",
  "Nutrition",
  "Supplements",
  "Roadmap",
  "App settings",
  "Messages",
] as const;

const TAB_FROM_QUERY: Record<string, (typeof TABS)[number]> = {
  programs: "Programs",
  nutrition: "Nutrition",
  supplements: "Supplements",
  roadmap: "Roadmap",
  settings: "App settings",
  messages: "Messages",
  checkins: "Check-ins",
  "weekly-checkins": "Weekly check-ins",
};

export function ClientDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isSelfClient = Boolean(user && id && user.id === id);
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
            <h1>
              {client.displayName}
              {isSelfClient ? (
                <span className="badge muted" style={{ marginLeft: 8, verticalAlign: "middle" }}>
                  you
                </span>
              ) : null}
            </h1>
            <p className="muted">@{client.username}</p>
            <p className="muted" style={{ fontSize: "0.8125rem" }}>
              Client ID: {client.id}
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <Link to={`/messaging?client=${encodeURIComponent(client.id)}`} className="btn btn-secondary">
            Message
          </Link>
          <Link
            to={`/clients/${encodeURIComponent(client.id)}?tab=weekly-checkins`}
            className="btn"
          >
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
              const tabQuery: Record<string, string> = {
                Programs: "programs",
                Nutrition: "nutrition",
                Supplements: "supplements",
                Roadmap: "roadmap",
                "Check-ins": "checkins",
                "Weekly check-ins": "weekly-checkins",
                "App settings": "settings",
                Messages: "messages",
              };
              const q = tabQuery[t];
              if (q) setSearchParams({ tab: q });
              else if (t === "Overview") setSearchParams({});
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
      ) : tab === "Supplements" ? (
        <div className="panel">
          <div className="panel-body">
            <ClientSupplementsEditor clientId={client.id} />
          </div>
        </div>
      ) : tab === "Roadmap" ? (
        <ClientRoadmapPage clientId={client.id} />
      ) : tab === "Check-ins" ? (
        <ClientCheckInsPanel clientId={client.id} clientName={client.displayName} />
      ) : tab === "Weekly check-ins" ? (
        <ClientWeeklyCheckInsPanel
          clientId={client.id}
          clientName={client.displayName}
          initialWeek={searchParams.get("week") ?? ""}
        />
      ) : (
      <div className="panel">
        <div className="panel-body">
          {tab === "Overview" && (
            <ClientOverviewPanel
              client={client}
              onClientUpdated={(updated) => setClient(updated)}
            />
          )}
          {tab === "App settings" && (
            <>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "0.95rem" }}>Plan editing</h3>
              <PlanControlToggle clientId={client.id} />
              <h3 style={{ margin: "1.5rem 0 0.75rem", fontSize: "0.95rem" }}>
                Cardio &amp; steps targets
              </h3>
              <ClientCardioTargetsEditor clientId={client.id} />
              <h3 style={{ margin: "1.5rem 0 0.75rem", fontSize: "0.95rem" }}>
                Check-in reminders
              </h3>
              <ClientCheckInRemindersEditor clientId={client.id} />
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

import { Link, useParams } from "react-router-dom";
import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { clientById } from "../mock/data";
import { PlanControlToggle } from "../components/PlanControlToggle";

const TABS = ["Overview", "Check-ins", "Programs", "Nutrition", "App settings", "Messages"] as const;

export function ClientDetailPage() {
  const { id } = useParams();
  const client = clientById(id ?? "");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");

  if (!client) {
    return (
      <div className="empty-state">
        <p>Client not found.</p>
        <Link to="/clients">Back to clients</Link>
      </div>
    );
  }

  return (
    <>
      <PlaceholderBanner>
        <span>
          Client profile tabs are UI placeholders. Editing will connect to member app data per client.
        </span>
      </PlaceholderBanner>

      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <Avatar name={client.name} hue={client.avatarHue} size="lg" />
          <div>
            <h1>{client.name}</h1>
            <p className="muted">{client.email}</p>
            {client.coachCode ? (
              <p className="muted" style={{ fontSize: "0.8125rem" }}>
                Coach code: <strong>{client.coachCode}</strong>
              </p>
            ) : null}
          </div>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button type="button" className="btn btn-secondary">
            Message
          </button>
          <button type="button" className="btn">
            Review check-in
          </button>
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
                <div className="label">Program adherence</div>
                <div className="value">{client.adherence}%</div>
              </div>
              <div className="metric-mini">
                <div className="label">Last check-in</div>
                <div className="value" style={{ fontSize: "1rem" }}>
                  {client.lastCheckIn}
                </div>
              </div>
              <div className="metric-mini">
                <div className="label">Active program</div>
                <div className="value" style={{ fontSize: "1rem" }}>
                  Push / Pull / Legs
                </div>
              </div>
              <div className="metric-mini">
                <div className="label">Weekly form</div>
                <div className="value" style={{ fontSize: "1rem" }}>
                  Due Friday
                </div>
              </div>
            </div>
          )}
          {tab === "Check-ins" && (
            <p className="muted">
              Daily log entries and weekly form submissions (with photo uploads) will appear here for
              review and approval.
            </p>
          )}
          {tab === "Programs" && (
            <p className="muted">Assign and edit workout programs for {client.name}.</p>
          )}
          {tab === "Nutrition" && (
            <p className="muted">Training day meals, rest day meals, and coaching roadmap.</p>
          )}
          {tab === "App settings" && (
            <>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "0.95rem" }}>Plan editing</h3>
              <PlanControlToggle clientId={client.id} />
              <p className="muted" style={{ marginTop: "1.25rem" }}>
                Homepage layout, theme, and labels remain client-controlled (future coach suggestions).
              </p>
            </>
          )}
          {tab === "Messages" && (
            <p className="muted">
              <Link to="/messaging">Open messaging</Link> to chat with {client.name}.
            </p>
          )}
        </div>
      </div>
    </>
  );
}

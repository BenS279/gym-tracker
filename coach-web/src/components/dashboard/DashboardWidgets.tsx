import { Link } from "react-router-dom";
import type {
  CoachDashboardAttentionClient,
  CoachDashboardPendingCheckIn,
  CoachDashboardRecentActivity,
} from "../../types/dashboard";
import { avatarHueFromId } from "../../lib/avatarHue";
import { Avatar } from "../Avatar";

function activityIcon(type: CoachDashboardRecentActivity["icon"]) {
  return type === "workout" ? "🏋" : "✓";
}

export function ClientsNeedingAttention({
  clients,
  loading,
}: {
  clients: CoachDashboardAttentionClient[];
  loading?: boolean;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Clients needing attention</h2>
        <Link to="/clients?filter=attention" className="btn btn-ghost btn-sm">
          View all
        </Link>
      </div>
      <div className="panel-body">
        {loading ? (
          <p className="muted">Loading…</p>
        ) : clients.length === 0 ? (
          <p className="muted">All clients are on track this week.</p>
        ) : (
          clients.map((c) => (
            <div key={c.id} className="attention-row">
              <div className="attention-client">
                <Avatar name={c.displayName} hue={avatarHueFromId(c.id)} size="sm" />
                <div>
                  <Link to={`/clients/${c.id}`}>
                    <strong>{c.displayName}</strong>
                  </Link>
                  <span className={`badge ${c.issueVariant}`}>{c.issue}</span>
                  <div className="muted" style={{ fontSize: "0.75rem", marginTop: 2 }}>
                    Last check-in: {c.lastCheckInLabel}
                  </div>
                </div>
              </div>
              <div className="attention-metric">
                <div className="metric-label">Adherence (7d)</div>
                <strong>{c.adherencePercent}%</strong>
                <div className="progress-bar">
                  <span style={{ width: `${c.adherencePercent}%` }} />
                </div>
              </div>
              <div className="muted" style={{ fontSize: "0.8125rem", maxWidth: 120 }}>
                {c.detail}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export function CheckInsAwaitingReview({
  pending,
  loading,
}: {
  pending: CoachDashboardPendingCheckIn[];
  loading?: boolean;
}) {
  return (
    <section className="panel" style={{ marginTop: "1.25rem" }}>
      <div className="panel-header">
        <h2>Check-ins awaiting review</h2>
        <Link to="/check-ins" className="btn btn-ghost btn-sm">
          Review all
        </Link>
      </div>
      <div className="panel-body">
        {loading ? (
          <p className="muted">Loading…</p>
        ) : pending.length === 0 ? (
          <p className="muted">No check-ins submitted in the last 7 days.</p>
        ) : (
          <div className="avatar-row">
            {pending.map((p) => (
              <Link
                key={p.clientId}
                to={`/clients/${p.clientId}?tab=checkins`}
                className="avatar-chip"
              >
                <span className="dot-new" aria-hidden />
                <Avatar name={p.displayName} hue={avatarHueFromId(p.clientId)} />
                <strong style={{ fontSize: "0.8125rem" }}>{p.displayName.split(" ")[0]}</strong>
                <span>{p.submittedAgo}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function RecentActivity({
  items,
  loading,
}: {
  items: CoachDashboardRecentActivity[];
  loading?: boolean;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Recent activity</h2>
      </div>
      <div className="panel-body">
        {loading ? (
          <p className="muted">Loading…</p>
        ) : items.length === 0 ? (
          <p className="muted">No client check-ins yet.</p>
        ) : (
          items.map((a) => (
            <div key={a.id} className="activity-item">
              <div className="activity-icon">{activityIcon(a.icon)}</div>
              <div className="activity-text">
                {a.text}
                <time>{a.time}</time>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

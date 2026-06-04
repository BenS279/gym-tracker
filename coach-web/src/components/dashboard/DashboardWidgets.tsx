import { Link } from "react-router-dom";
import {
  ATTENTION_CLIENTS,
  PENDING_CHECKINS,
  PROGRESS_METRICS,
  RECENT_ACTIVITY,
  SCHEDULE_TODAY,
  type ActivityItem,
} from "../../mock/data";
import { Avatar } from "../Avatar";

function activityIcon(type: ActivityItem["icon"]) {
  const map: Record<ActivityItem["icon"], string> = {
    checkin: "✓",
    workout: "🏋",
    photo: "📷",
    payment: "$",
    message: "💬",
  };
  return map[type];
}

export function ClientsNeedingAttention() {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Clients needing attention</h2>
        <Link to="/clients?filter=attention" className="btn btn-ghost btn-sm">
          View all
        </Link>
      </div>
      <div className="panel-body">
        {ATTENTION_CLIENTS.map((c) => (
          <div key={c.id} className="attention-row">
            <div className="attention-client">
              <Avatar name={c.name} hue={c.avatarHue} size="sm" />
              <div>
                <strong>{c.name}</strong>
                <span className={`badge ${c.issueVariant}`}>{c.issue}</span>
                <div className="muted" style={{ fontSize: "0.75rem", marginTop: 2 }}>
                  Last check-in: {c.lastCheckIn}
                </div>
              </div>
            </div>
            <div className="attention-metric">
              <div className="metric-label">{c.metricLabel}</div>
              <strong>{c.metricValue}</strong>
              {c.metricPercent != null ? (
                <div className="progress-bar">
                  <span style={{ width: `${c.metricPercent}%` }} />
                </div>
              ) : null}
            </div>
            <div className="muted" style={{ fontSize: "0.8125rem", maxWidth: 120 }}>
              {c.detail}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function TodaysSchedule() {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Today&apos;s schedule</h2>
      </div>
      <div className="panel-body">
        {SCHEDULE_TODAY.map((item) => (
          <div key={item.id} className="schedule-item">
            <div className="schedule-time">{item.time}</div>
            <div className="schedule-icon">📅</div>
            <div className="schedule-body">
              <strong>{item.title}</strong>
              <span>{item.subtitle}</span>
            </div>
            <button type="button" className="btn btn-secondary btn-sm">
              {item.action}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CheckInsAwaitingReview() {
  return (
    <section className="panel" style={{ marginTop: "1.25rem" }}>
      <div className="panel-header">
        <h2>Check-ins awaiting review</h2>
        <Link to="/check-ins" className="btn btn-ghost btn-sm">
          Review all
        </Link>
      </div>
      <div className="panel-body">
        <div className="avatar-row">
          {PENDING_CHECKINS.map((p) => (
            <Link key={p.id} to="/check-ins" className="avatar-chip">
              <span className="dot-new" aria-hidden />
              <Avatar name={p.name} hue={p.avatarHue} />
              <strong style={{ fontSize: "0.8125rem" }}>{p.name.split(" ")[0]}</strong>
              <span>{p.submittedAgo}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ClientProgressOverview() {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Client progress overview</h2>
      </div>
      <div className="panel-body">
        <div className="metrics-mini-grid">
          {PROGRESS_METRICS.map((m) => {
            const max = Math.max(...m.trend.map(Math.abs));
            return (
              <div key={m.label} className="metric-mini">
                <div className="label">{m.label}</div>
                <div className="value">{m.value}</div>
                <div className="sparkline" aria-hidden>
                  {m.trend.map((v, i) => (
                    <span
                      key={i}
                      style={{ height: `${Math.max(12, (Math.abs(v) / max) * 100)}%` }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="insight-banner">
          <p>
            <strong>5 clients</strong> are trending down in weight. Your clients are making great
            progress overall.
          </p>
          <button type="button" className="btn btn-secondary btn-sm">
            View details
          </button>
        </div>
      </div>
    </section>
  );
}

export function RecentActivity() {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Recent activity</h2>
      </div>
      <div className="panel-body">
        {RECENT_ACTIVITY.map((a) => (
          <div key={a.id} className="activity-item">
            <div className="activity-icon">{activityIcon(a.icon)}</div>
            <div className="activity-text">
              {a.text}
              {a.meta ? <span style={{ color: "var(--success)", marginLeft: 6 }}>{a.meta}</span> : null}
              <time>{a.time}</time>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

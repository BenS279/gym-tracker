import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";

interface ActivityData {
  stats: {
    usersActive: number;
    usersBlocked: number;
    usersDeleted: number;
    usersTotal: number;
  };
  recentLogins: Array<{
    id: string;
    username: string;
    success: boolean;
    failureReason: string | null;
    failureReasonLabel: string;
    ipAddress: string | null;
    createdAt: string;
  }>;
  recentAudit: Array<{
    id: string;
    action: string;
    targetType: string | null;
    targetId: string | null;
    createdAt: string;
  }>;
}

export function DashboardPage() {
  const [data, setData] = useState<ActivityData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<ActivityData>("/activity?limit=15")
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load."));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  return (
    <>
      <div className="page-header">
        <h1>Dashboard</h1>
        <Link to="/users" className="btn">
          Manage users
        </Link>
      </div>

      <div className="stats-grid">
        <div className="stat">
          <div className="stat-label">Active users</div>
          <div className="stat-value">{data.stats.usersActive}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Blocked</div>
          <div className="stat-value">{data.stats.usersBlocked}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Deleted</div>
          <div className="stat-value">{data.stats.usersDeleted}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Total accounts</div>
          <div className="stat-value">{data.stats.usersTotal}</div>
        </div>
      </div>

      <div className="card">
        <h2>Recent logins</h2>
        <ul className="activity-list">
          {data.recentLogins.length === 0 ? (
            <li className="muted">No login events yet.</li>
          ) : (
            data.recentLogins.map((e) => (
              <li key={e.id}>
                <strong>{e.username}</strong>{" "}
                {e.success ? (
                  "signed in"
                ) : (
                  <>
                    failed
                    {e.failureReasonLabel && e.failureReasonLabel !== "—" ? (
                      <> — {e.failureReasonLabel}</>
                    ) : null}
                  </>
                )}
                {e.ipAddress ? ` · ${e.ipAddress}` : ""} ·{" "}
                {new Date(e.createdAt).toLocaleString()}
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="card">
        <h2>Admin activity</h2>
        <ul className="activity-list">
          {data.recentAudit.length === 0 ? (
            <li className="muted">No admin actions yet.</li>
          ) : (
            data.recentAudit.map((e) => (
              <li key={e.id}>
                <strong>{e.action}</strong>
                {e.targetType ? ` · ${e.targetType}` : ""}
                {e.targetId ? ` #${e.targetId}` : ""} ·{" "}
                {new Date(e.createdAt).toLocaleString()}
              </li>
            ))
          )}
        </ul>
      </div>
    </>
  );
}

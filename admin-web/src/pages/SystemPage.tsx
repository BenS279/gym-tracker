import { useEffect, useState } from "react";
import { apiFetch } from "../api";

interface HealthData {
  ok: boolean;
  checks: {
    database: boolean;
    tables: Record<string, { exists: boolean; rows: number | null }>;
  };
}

export function SystemPage() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<HealthData>("/health")
      .then(setHealth)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load."));
  }, []);

  return (
    <>
      <div className="page-header">
        <h1>System</h1>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {!health ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="card">
          <h2>Database</h2>
          <p>
            Status:{" "}
            <strong style={{ color: health.checks.database ? "var(--success)" : "var(--danger)" }}>
              {health.checks.database ? "connected" : "error"}
            </strong>
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Table</th>
                  <th>Exists</th>
                  <th>Rows</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(health.checks.tables).map(([name, t]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{t.exists ? "yes" : "no"}</td>
                    <td>{t.rows ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

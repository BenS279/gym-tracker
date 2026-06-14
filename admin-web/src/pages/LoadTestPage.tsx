import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../api";

interface LoadTestStatus {
  enabled: boolean;
  running: boolean;
  clients: number;
  targetClients: number;
  maxClients: number;
  startedAt: string | null;
  baseUrl: string;
  profile: {
    name: string;
    scenarioCount: number;
    authenticated: boolean;
    description: string;
  };
  auth: {
    configured: boolean;
    mode: string;
    detail: string;
  };
  stats: {
    totalRequests: number;
    totalErrors: number;
    avgLatencyMs: number;
    requestsPerSecond: number;
    bytesReceived: number;
    errorRatePercent: number;
    authFailures: number;
  };
}

interface RuntimeMetrics {
  collectedAt: string;
  uptimeSec: number;
  process: {
    cpuPercent: number;
    memory: {
      rssBytes: number;
      heapUsedBytes: number;
      heapTotalBytes: number;
      externalBytes: number;
    };
  };
  host: {
    platform: string;
    cpuCount: number;
    loadAvg: number[];
    memory: {
      totalBytes: number;
      freeBytes: number;
      usedBytes: number;
      usedPercent: number;
    };
  };
  database: {
    pingMs: number | null;
    pool: { total: number; idle: number; waiting: number };
    activity: { totalConnections: number; activeQueries: number } | null;
    stats: {
      backends: number;
      transactionsCommitted: number;
      transactionsRolledBack: number;
      blocksRead: number;
      blocksHit: number;
      cacheHitPercent: number | null;
    } | null;
  };
  ping: { apiHealthMs: number | null };
}

interface MetricsResponse {
  metrics: RuntimeMetrics;
  loadTest: LoadTestStatus;
}

function mb(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatLoad(load: number[]): string {
  if (load.every((v) => v === 0)) return "n/a (Windows)";
  return load.map((v) => v.toFixed(2)).join(" / ");
}

export function LoadTestPage() {
  const [data, setData] = useState<MetricsResponse | null>(null);
  const [clientCount, setClientCount] = useState(10);
  const [maxClientLimit, setMaxClientLimit] = useState(1000);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [disabledReason, setDisabledReason] = useState<string | null>(null);
  const pollRef = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<MetricsResponse>("/load-test/metrics");
      setData(res);
      setMaxClientLimit(res.loadTest.maxClients);
      setClientCount((current) => Math.min(current, res.loadTest.maxClients));
      setDisabledReason(null);
      setError("");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load metrics.";
      if (msg.includes("disabled") || msg.includes("LOAD_TEST_ENABLED")) {
        setDisabledReason(msg);
      } else {
        setError(msg);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
    pollRef.current = window.setInterval(() => {
      void refresh();
    }, 4000);
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, [refresh]);

  async function runAction(
    action: () => Promise<LoadTestStatus>,
    successMsg: string
  ): Promise<void> {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(successMsg);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  function onStart(e: FormEvent) {
    e.preventDefault();
    void runAction(
      () => apiFetch<LoadTestStatus>("/load-test/start", { method: "POST", body: { clients: clientCount } }),
      `Started load test with ${clientCount} simulated clients.`
    );
  }

  function onStop() {
    void runAction(
      () => apiFetch<LoadTestStatus>("/load-test/stop", { method: "POST", body: {} }),
      "Load test stopped."
    );
  }

  function onUpdateClients(e: FormEvent) {
    e.preventDefault();
    void runAction(
      () =>
        apiFetch<LoadTestStatus>("/load-test/clients", {
          method: "PATCH",
          body: { clients: clientCount },
        }),
      `Updated to ${clientCount} simulated clients.`
    );
  }

  function onUpdateMaxLimit(e: FormEvent) {
    e.preventDefault();
    void runAction(
      () =>
        apiFetch<LoadTestStatus>("/load-test/max-clients", {
          method: "PATCH",
          body: { maxClients: maxClientLimit },
        }),
      `Max client limit set to ${maxClientLimit}.`
    );
  }

  if (disabledReason) {
    return (
      <>
        <div className="page-header">
          <h1>Load test</h1>
        </div>
        <div className="card">
          <h2>Not enabled</h2>
          <p className="muted">
            Load testing is turned off on this server. Add{" "}
            <code>LOAD_TEST_ENABLED=true</code> to the server environment (staging or local only — do not
            enable in production), then restart the API.
          </p>
          <p className="error">{disabledReason}</p>
        </div>
      </>
    );
  }

  const metrics = data?.metrics;
  const loadTest = data?.loadTest;

  return (
    <>
      <div className="page-header">
        <h1>Load test</h1>
      </div>

      {error ? <p className="error">{error}</p> : null}
      {message ? <p style={{ color: "var(--success)" }}>{message}</p> : null}

      <div className="card">
        <h2>Simulated clients</h2>
        <p className="muted">
          Each simulated client follows a member-app traffic profile: daily check-ins, nutrition logs,
          food search, workouts, messaging, and related reads/writes with realistic pauses (about 0.8–4.5s).
          Use on staging or local infrastructure only.
        </p>
        {loadTest ? (
          <div className="muted" style={{ marginBottom: "0.75rem" }}>
            <strong>Profile:</strong> {loadTest.profile.name} ({loadTest.profile.scenarioCount} scenarios)
            — {loadTest.profile.description}
            <br />
            <strong>Auth:</strong>{" "}
            {loadTest.auth.configured ? (
              loadTest.auth.detail
            ) : (
              <>
                Not configured — only public routes run. Set{" "}
                <code>LOAD_TEST_PASSWORD</code> and seed users with{" "}
                <code>npm run db:seed-load-test-users</code>.
              </>
            )}
          </div>
        ) : null}
        <form onSubmit={onStart} className="form-row" style={{ alignItems: "flex-end", gap: "1rem", flexWrap: "wrap" }}>
          <label style={{ flex: "0 0 auto" }}>
            Simulated clients
            <input
              type="number"
              min={1}
              max={loadTest?.maxClients ?? maxClientLimit}
              value={clientCount}
              onChange={(e) =>
                setClientCount(
                  Math.max(1, Math.min(Number(e.target.value) || 1, loadTest?.maxClients ?? maxClientLimit))
                )
              }
              style={{ display: "block", marginTop: "0.35rem", width: "8rem" }}
            />
          </label>
          <label style={{ flex: "0 0 auto" }}>
            Max client limit
            <input
              type="number"
              min={1}
              max={10000}
              value={maxClientLimit}
              onChange={(e) => setMaxClientLimit(Math.max(1, Math.min(Number(e.target.value) || 1, 10000)))}
              style={{ display: "block", marginTop: "0.35rem", width: "8rem" }}
            />
          </label>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              void onUpdateMaxLimit(e as unknown as FormEvent);
            }}
          >
            Save max limit
          </button>
          {!loadTest?.running ? (
            <button type="submit" className="btn" disabled={busy}>
              Start load test
            </button>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={onStop} disabled={busy}>
                Stop
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={(e) => {
                  e.preventDefault();
                  void onUpdateClients(e as unknown as FormEvent);
                }}
              >
                Apply client count
              </button>
            </>
          )}
        </form>
        {loadTest ? (
          <p className="muted" style={{ marginTop: "0.75rem" }}>
            Status:{" "}
            <strong style={{ color: loadTest.running ? "var(--success)" : undefined }}>
              {loadTest.running ? "running" : "idle"}
            </strong>
            {loadTest.running ? (
              <>
                {" "}
                · {loadTest.clients} active workers (target {loadTest.targetClients})
              </>
            ) : null}
            {" "}
            · max {loadTest.maxClients} simulated clients
            <br />
            Target: {loadTest.baseUrl}
          </p>
        ) : null}
      </div>

      {loadTest?.running ? (
        <div className="stats-grid" style={{ marginTop: "1rem" }}>
          <div className="stat">
            <div className="stat-label">Requests / sec</div>
            <div className="stat-value">{loadTest.stats.requestsPerSecond}</div>
          </div>
          <div className="stat">
            <div className="stat-label">Avg latency</div>
            <div className="stat-value">{loadTest.stats.avgLatencyMs} ms</div>
          </div>
          <div className="stat">
            <div className="stat-label">Total requests</div>
            <div className="stat-value">{loadTest.stats.totalRequests}</div>
          </div>
          <div className="stat">
            <div className="stat-label">Error rate</div>
            <div className="stat-value">{loadTest.stats.errorRatePercent}%</div>
          </div>
          <div className="stat">
            <div className="stat-label">Auth failures</div>
            <div className="stat-value">{loadTest.stats.authFailures}</div>
          </div>
          <div className="stat">
            <div className="stat-label">Data received</div>
            <div className="stat-value">{mb(loadTest.stats.bytesReceived)}</div>
          </div>
        </div>
      ) : null}

      {!metrics ? (
        <p className="muted" style={{ marginTop: "1rem" }}>
          Loading metrics…
        </p>
      ) : (
        <>
          <div className="stats-grid" style={{ marginTop: "1rem" }}>
            <div className="stat">
              <div className="stat-label">Process CPU</div>
              <div className="stat-value">{metrics.process.cpuPercent}%</div>
            </div>
            <div className="stat">
              <div className="stat-label">Process RAM (RSS)</div>
              <div className="stat-value">{mb(metrics.process.memory.rssBytes)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Host RAM used</div>
              <div className="stat-value">{metrics.host.memory.usedPercent}%</div>
            </div>
            <div className="stat">
              <div className="stat-label">API health ping</div>
              <div className="stat-value">
                {metrics.ping.apiHealthMs != null ? `${metrics.ping.apiHealthMs} ms` : "—"}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Database ping</div>
              <div className="stat-value">
                {metrics.database.pingMs != null ? `${metrics.database.pingMs} ms` : "—"}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Uptime</div>
              <div className="stat-value">{metrics.uptimeSec}s</div>
            </div>
          </div>

          <div className="card" style={{ marginTop: "1rem" }}>
            <h2>Infrastructure</h2>
            <div className="table-wrap">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">Host platform</th>
                    <td>
                      {metrics.host.platform} · {metrics.host.cpuCount} CPUs · load avg{" "}
                      {formatLoad(metrics.host.loadAvg)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Host memory</th>
                    <td>
                      {mb(metrics.host.memory.usedBytes)} / {mb(metrics.host.memory.totalBytes)} used (
                      {mb(metrics.host.memory.freeBytes)} free)
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Node heap</th>
                    <td>
                      {mb(metrics.process.memory.heapUsedBytes)} /{" "}
                      {mb(metrics.process.memory.heapTotalBytes)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">DB connection pool</th>
                    <td>
                      {metrics.database.pool.total} total · {metrics.database.pool.idle} idle ·{" "}
                      {metrics.database.pool.waiting} waiting
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">DB connections</th>
                    <td>
                      {metrics.database.activity
                        ? `${metrics.database.activity.activeQueries} active / ${metrics.database.activity.totalConnections} total`
                        : "—"}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">DB cache hit</th>
                    <td>
                      {metrics.database.stats?.cacheHitPercent != null
                        ? `${metrics.database.stats.cacheHitPercent}%`
                        : "—"}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Simulated traffic</th>
                    <td>
                      {loadTest?.stats.bytesReceived
                        ? `${mb(loadTest.stats.bytesReceived)} received by workers`
                        : "Start a load test to measure request throughput"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="muted" style={{ marginTop: "0.75rem" }}>
              Metrics refresh every 4 seconds. Host NIC bandwidth is not available from Node — use your
              hosting provider dashboard for full network graphs.
            </p>
            <p className="muted">
              Last updated {new Date(metrics.collectedAt).toLocaleTimeString()}
            </p>
          </div>
        </>
      )}
    </>
  );
}

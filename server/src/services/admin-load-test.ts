import { collectRuntimeMetrics } from "../lib/runtime-metrics.js";
import {
  clearLoadTestAuthCache,
  getLoadTestWorkerToken,
  loadTestAuthConfigured,
  loadTestAuthSummary,
} from "../lib/load-test-auth.js";
import { loadTestProfileSummary, pickLoadTestScenario } from "../lib/load-test-profile.js";

export interface LoadTestStatus {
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

interface WorkerHandle {
  id: number;
  abort: AbortController;
}

let running = false;
let targetClients = 0;
let startedAt: string | null = null;
const workers = new Map<number, WorkerHandle>();
let nextWorkerId = 1;

let totalRequests = 0;
let totalErrors = 0;
let authFailures = 0;
let latencySumMs = 0;
let bytesReceived = 0;
let requestsInWindow = 0;
let windowStartedAt = Date.now();

function loadTestEnabled(): boolean {
  return process.env.LOAD_TEST_ENABLED === "true";
}

const DEFAULT_MAX_CLIENTS = 1000;
const ABSOLUTE_MAX_CLIENTS = 10_000;

let maxClientsLimit = resolveInitialMaxClients();

function resolveInitialMaxClients(): number {
  const configured = Number(process.env.LOAD_TEST_MAX_CLIENTS);
  if (Number.isFinite(configured) && configured > 0) {
    return Math.min(Math.trunc(configured), ABSOLUTE_MAX_CLIENTS);
  }
  return DEFAULT_MAX_CLIENTS;
}

function maxClients(): number {
  return maxClientsLimit;
}

export function setLoadTestMaxClientsLimit(limit: number): LoadTestStatus {
  if (!loadTestEnabled()) {
    throw new Error("Load testing is disabled. Set LOAD_TEST_ENABLED=true on the server.");
  }
  if (!Number.isFinite(limit) || limit < 1) {
    throw new Error("maxClients must be a positive number.");
  }
  maxClientsLimit = Math.max(1, Math.min(Math.trunc(limit), ABSOLUTE_MAX_CLIENTS));
  if (running && targetClients > maxClientsLimit) {
    targetClients = maxClientsLimit;
    syncWorkers();
  }
  return getLoadTestStatus();
}

function baseUrl(): string {
  if (process.env.LOAD_TEST_BASE_URL?.trim()) {
    return process.env.LOAD_TEST_BASE_URL.trim().replace(/\/$/, "");
  }
  const port = Number(process.env.PORT) || 3000;
  const prefix = (process.env.API_PATH_PREFIX ?? "").replace(/\/$/, "");
  return `http://127.0.0.1:${port}${prefix}`;
}

function thinkTimeMs(multiplier = 1): number {
  const min = Number(process.env.LOAD_TEST_THINK_MS_MIN) || 800;
  const max = Number(process.env.LOAD_TEST_THINK_MS_MAX) || 4500;
  const base = min + Math.floor(Math.random() * Math.max(max - min, 1));
  return Math.round(base * multiplier);
}

function recordRequest(ok: boolean, latencyMs: number, bytes: number, authError = false): void {
  totalRequests += 1;
  if (!ok) totalErrors += 1;
  if (authError) authFailures += 1;
  latencySumMs += latencyMs;
  bytesReceived += bytes;
  requestsInWindow += 1;
}

function requestsPerSecond(): number {
  const elapsedSec = Math.max((Date.now() - windowStartedAt) / 1000, 0.001);
  const rps = requestsInWindow / elapsedSec;
  if (elapsedSec >= 1) {
    requestsInWindow = 0;
    windowStartedAt = Date.now();
  }
  return Math.round(rps * 10) / 10;
}

async function executeScenario(
  workerId: number,
  abort: AbortSignal,
  authAvailable: boolean,
  picked: ReturnType<typeof pickLoadTestScenario>
): Promise<void> {
  const { scenario, urlPath, body } = picked;
  const url = `${baseUrl()}${urlPath}`;
  const started = performance.now();
  let ok = false;
  let bytes = 0;
  let authError = false;

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (scenario.requiresAuth) {
      const token = await getLoadTestWorkerToken(workerId);
      if (!token) {
        authError = true;
        recordRequest(false, performance.now() - started, 0, true);
        return;
      }
      headers.Authorization = `Bearer ${token}`;
    }
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(url, {
      method: scenario.method,
      signal: abort,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    ok = res.ok;
    if (scenario.requiresAuth && res.status === 401) {
      authError = true;
      ok = false;
      clearLoadTestAuthCache();
    }
    const buf = await res.arrayBuffer();
    bytes = buf.byteLength;
  } catch {
    if (abort.aborted) return;
    ok = false;
  }

  recordRequest(ok, performance.now() - started, bytes, authError);
}

async function runWorker(workerId: number, abort: AbortSignal): Promise<void> {
  const authAvailable = loadTestAuthConfigured();
  while (!abort.aborted && running) {
    const picked = pickLoadTestScenario(workerId, authAvailable);
    await executeScenario(workerId, abort, authAvailable, picked);

    await new Promise<void>((resolve) => {
      const timer = setTimeout(
        resolve,
        thinkTimeMs(picked.scenario.thinkMultiplier ?? 1)
      );
      abort.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true }
      );
    });
  }
}

function startWorker(): void {
  const id = nextWorkerId++;
  const abort = new AbortController();
  workers.set(id, { id, abort });
  void runWorker(id, abort.signal).finally(() => {
    workers.delete(id);
  });
}

function stopWorker(): void {
  const entries = [...workers.values()];
  const worker = entries[entries.length - 1];
  if (!worker) return;
  worker.abort.abort();
  workers.delete(worker.id);
}

function syncWorkers(): void {
  while (workers.size < targetClients && running) {
    startWorker();
  }
  while (workers.size > targetClients) {
    stopWorker();
  }
}

export function isLoadTestEnabled(): boolean {
  return loadTestEnabled();
}

export function getLoadTestStatus(): LoadTestStatus {
  const authAvailable = loadTestAuthConfigured();
  const avgLatencyMs =
    totalRequests > 0 ? Math.round((latencySumMs / totalRequests) * 10) / 10 : 0;
  const errorRatePercent =
    totalRequests > 0 ? Math.round((totalErrors / totalRequests) * 1000) / 10 : 0;

  return {
    enabled: loadTestEnabled(),
    running,
    clients: workers.size,
    targetClients,
    maxClients: maxClients(),
    startedAt,
    baseUrl: baseUrl(),
    profile: loadTestProfileSummary(authAvailable),
    auth: loadTestAuthSummary(),
    stats: {
      totalRequests,
      totalErrors,
      avgLatencyMs,
      requestsPerSecond: running ? requestsPerSecond() : 0,
      bytesReceived,
      errorRatePercent,
      authFailures,
    },
  };
}

export function startLoadTest(clients: number): LoadTestStatus {
  if (!loadTestEnabled()) {
    throw new Error("Load testing is disabled. Set LOAD_TEST_ENABLED=true on the server.");
  }
  const capped = Math.max(1, Math.min(clients, maxClients()));
  if (!running) {
    totalRequests = 0;
    totalErrors = 0;
    authFailures = 0;
    latencySumMs = 0;
    bytesReceived = 0;
    requestsInWindow = 0;
    windowStartedAt = Date.now();
    startedAt = new Date().toISOString();
    clearLoadTestAuthCache();
    running = true;
  }
  targetClients = capped;
  syncWorkers();
  return getLoadTestStatus();
}

export function stopLoadTest(): LoadTestStatus {
  running = false;
  targetClients = 0;
  for (const worker of workers.values()) {
    worker.abort.abort();
  }
  workers.clear();
  startedAt = null;
  clearLoadTestAuthCache();
  return getLoadTestStatus();
}

export function setLoadTestClients(clients: number): LoadTestStatus {
  if (!loadTestEnabled()) {
    throw new Error("Load testing is disabled. Set LOAD_TEST_ENABLED=true on the server.");
  }
  if (!running) {
    throw new Error("Load test is not running.");
  }
  targetClients = Math.max(1, Math.min(clients, maxClients()));
  syncWorkers();
  return getLoadTestStatus();
}

export async function collectLoadTestMetrics(): Promise<{
  metrics: Awaited<ReturnType<typeof collectRuntimeMetrics>>;
  loadTest: LoadTestStatus;
}> {
  let apiHealthPingMs: number | null = null;
  try {
    const started = performance.now();
    const res = await fetch(`${baseUrl()}/health`, { headers: { Accept: "application/json" } });
    await res.arrayBuffer();
    apiHealthPingMs = Math.round(performance.now() - started);
  } catch {
    apiHealthPingMs = null;
  }

  const metrics = await collectRuntimeMetrics(apiHealthPingMs);
  return { metrics, loadTest: getLoadTestStatus() };
}

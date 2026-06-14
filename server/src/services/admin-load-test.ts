import { collectRuntimeMetrics } from "../lib/runtime-metrics.js";

const ENDPOINTS = [
  { path: "/health", weight: 3 },
  { path: "/public/site-config", weight: 1 },
  { path: "/", weight: 1 },
] as const;

export interface LoadTestStatus {
  enabled: boolean;
  running: boolean;
  clients: number;
  targetClients: number;
  maxClients: number;
  startedAt: string | null;
  baseUrl: string;
  stats: {
    totalRequests: number;
    totalErrors: number;
    avgLatencyMs: number;
    requestsPerSecond: number;
    bytesReceived: number;
    errorRatePercent: number;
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

function bearerToken(): string | null {
  const token = process.env.LOAD_TEST_BEARER_TOKEN?.trim();
  return token || null;
}

function thinkTimeMs(): number {
  const min = Number(process.env.LOAD_TEST_THINK_MS_MIN) || 400;
  const max = Number(process.env.LOAD_TEST_THINK_MS_MAX) || 1800;
  return min + Math.floor(Math.random() * Math.max(max - min, 1));
}

function pickPath(): string {
  const totalWeight = ENDPOINTS.reduce((sum, e) => sum + e.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const endpoint of ENDPOINTS) {
    roll -= endpoint.weight;
    if (roll <= 0) return endpoint.path;
  }
  return ENDPOINTS[0].path;
}

function recordRequest(ok: boolean, latencyMs: number, bytes: number): void {
  totalRequests += 1;
  if (!ok) totalErrors += 1;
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

async function runWorker(abort: AbortSignal): Promise<void> {
  const token = bearerToken();
  while (!abort.aborted && running) {
    const path = pickPath();
    const url = `${baseUrl()}${path}`;
    const started = performance.now();
    let ok = false;
    let bytes = 0;
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(url, { signal: abort, headers });
      ok = res.ok || res.status === 401;
      const buf = await res.arrayBuffer();
      bytes = buf.byteLength;
    } catch (err) {
      if (abort.aborted) break;
      ok = false;
    }
    recordRequest(ok, performance.now() - started, bytes);

    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, thinkTimeMs());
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
  void runWorker(abort.signal).finally(() => {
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
    stats: {
      totalRequests,
      totalErrors,
      avgLatencyMs,
      requestsPerSecond: running ? requestsPerSecond() : 0,
      bytesReceived,
      errorRatePercent,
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
    latencySumMs = 0;
    bytesReceived = 0;
    requestsInWindow = 0;
    windowStartedAt = Date.now();
    startedAt = new Date().toISOString();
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

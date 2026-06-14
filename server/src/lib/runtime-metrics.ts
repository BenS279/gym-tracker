import os from "node:os";
import { getPool, query } from "../db.js";

let lastCpuSample = process.cpuUsage();
let lastCpuSampleAt = Date.now();

function sampleProcessCpuPercent(): number {
  const now = Date.now();
  const elapsedMs = Math.max(now - lastCpuSampleAt, 1);
  const delta = process.cpuUsage(lastCpuSample);
  lastCpuSample = process.cpuUsage();
  lastCpuSampleAt = now;
  const cpuMs = (delta.user + delta.system) / 1000;
  return Math.round(Math.min(100, (cpuMs / elapsedMs) * 100) * 10) / 10;
}

function formatBytes(n: number): number {
  return Math.round(n);
}

export interface RuntimeMetrics {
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
    platform: NodeJS.Platform;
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
    pool: {
      total: number;
      idle: number;
      waiting: number;
    };
    activity: {
      totalConnections: number;
      activeQueries: number;
    } | null;
    stats: {
      backends: number;
      transactionsCommitted: number;
      transactionsRolledBack: number;
      blocksRead: number;
      blocksHit: number;
      cacheHitPercent: number | null;
    } | null;
  };
  ping: {
    apiHealthMs: number | null;
  };
}

export async function collectRuntimeMetrics(
  apiHealthPingMs?: number | null
): Promise<RuntimeMetrics> {
  const mem = process.memoryUsage();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;

  let pingMs: number | null = null;
  let poolStats = { total: 0, idle: 0, waiting: 0 };
  let activity: RuntimeMetrics["database"]["activity"] = null;
  let dbStats: RuntimeMetrics["database"]["stats"] = null;

  try {
    const pool = getPool();
    poolStats = {
      total: pool.totalCount,
      idle: pool.idleCount,
      waiting: pool.waitingCount,
    };

    const pingStart = performance.now();
    await query("SELECT 1");
    pingMs = Math.round(performance.now() - pingStart);

    const activityRes = await query<{
      total: string;
      active: string;
    }>(
      `SELECT COUNT(*)::text AS total,
              COUNT(*) FILTER (WHERE state = 'active')::text AS active
       FROM pg_stat_activity
       WHERE datname = current_database()`
    );
    activity = {
      totalConnections: Number(activityRes.rows[0]?.total ?? 0),
      activeQueries: Number(activityRes.rows[0]?.active ?? 0),
    };

    const statsRes = await query<{
      backends: string;
      xact_commit: string;
      xact_rollback: string;
      blks_read: string;
      blks_hit: string;
    }>(
      `SELECT numbackends::text AS backends,
              xact_commit::text,
              xact_rollback::text,
              blks_read::text,
              blks_hit::text
       FROM pg_stat_database
       WHERE datname = current_database()`
    );
    const row = statsRes.rows[0];
    if (row) {
      const blksRead = Number(row.blks_read);
      const blksHit = Number(row.blks_hit);
      const blockTotal = blksRead + blksHit;
      dbStats = {
        backends: Number(row.backends),
        transactionsCommitted: Number(row.xact_commit),
        transactionsRolledBack: Number(row.xact_rollback),
        blocksRead: blksRead,
        blocksHit: blksHit,
        cacheHitPercent:
          blockTotal > 0 ? Math.round((blksHit / blockTotal) * 1000) / 10 : null,
      };
    }
  } catch {
    pingMs = null;
  }

  return {
    collectedAt: new Date().toISOString(),
    uptimeSec: Math.round(process.uptime()),
    process: {
      cpuPercent: sampleProcessCpuPercent(),
      memory: {
        rssBytes: formatBytes(mem.rss),
        heapUsedBytes: formatBytes(mem.heapUsed),
        heapTotalBytes: formatBytes(mem.heapTotal),
        externalBytes: formatBytes(mem.external),
      },
    },
    host: {
      platform: process.platform,
      cpuCount: os.cpus().length,
      loadAvg: os.loadavg().map((v) => Math.round(v * 100) / 100),
      memory: {
        totalBytes: totalMem,
        freeBytes: freeMem,
        usedBytes: usedMem,
        usedPercent: Math.round((usedMem / totalMem) * 1000) / 10,
      },
    },
    database: {
      pingMs,
      pool: poolStats,
      activity,
      stats: dbStats,
    },
    ping: {
      apiHealthMs: apiHealthPingMs ?? null,
    },
  };
}

export function formatMegabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

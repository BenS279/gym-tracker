import { createAuthToken } from "./jwt.js";
import { verifyPassword } from "./password.js";
import {
  fetchUserAuthState,
  fetchUserCredentialsByUsername,
  userAuthStateAllowsLogin,
} from "./user-auth-state.js";

export interface LoadTestAccount {
  username: string;
}

const tokenCache = new Map<number, string>();

function sharedPassword(): string | null {
  const password = process.env.LOAD_TEST_PASSWORD?.trim();
  return password || null;
}

function staticBearerToken(): string | null {
  const token = process.env.LOAD_TEST_BEARER_TOKEN?.trim();
  return token || null;
}

function parseUserPool(): LoadTestAccount[] {
  const raw = process.env.LOAD_TEST_USER_POOL?.trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((row) => {
        if (!row || typeof row !== "object") return null;
        const username = String((row as { username?: string }).username ?? "")
          .trim()
          .toLowerCase();
        return username ? { username } : null;
      })
      .filter((row): row is LoadTestAccount => Boolean(row));
  } catch {
    return [];
  }
}

function prefixPoolSize(): number {
  const configured = Number(process.env.LOAD_TEST_USER_COUNT);
  if (Number.isFinite(configured) && configured > 0) {
    return Math.trunc(configured);
  }
  return 500;
}

export function resolveLoadTestUsername(workerId: number): string | null {
  if (staticBearerToken()) return null;

  const pool = parseUserPool();
  if (pool.length > 0) {
    return pool[(workerId - 1) % pool.length].username;
  }

  const single = process.env.LOAD_TEST_USERNAME?.trim().toLowerCase();
  if (single) return single;

  const prefix = process.env.LOAD_TEST_USER_PREFIX?.trim().toLowerCase() || "loadtest";
  const pad = Math.max(1, Number(process.env.LOAD_TEST_USER_PAD) || 3);
  const index = ((workerId - 1) % prefixPoolSize()) + 1;
  return `${prefix}${String(index).padStart(pad, "0")}`;
}

export function loadTestAuthConfigured(): boolean {
  if (staticBearerToken()) return true;
  if (!sharedPassword()) return false;
  if (parseUserPool().length > 0) return true;
  if (process.env.LOAD_TEST_USERNAME?.trim()) return true;
  return true;
}

export function loadTestAuthSummary(): {
  configured: boolean;
  mode: "bearer" | "pool" | "prefix" | "single" | "none";
  detail: string;
} {
  if (staticBearerToken()) {
    return {
      configured: true,
      mode: "bearer",
      detail: "All workers share LOAD_TEST_BEARER_TOKEN.",
    };
  }
  const pool = parseUserPool();
  if (pool.length > 0) {
    return {
      configured: Boolean(sharedPassword()),
      mode: "pool",
      detail: `${pool.length} accounts in LOAD_TEST_USER_POOL with LOAD_TEST_PASSWORD.`,
    };
  }
  if (process.env.LOAD_TEST_USERNAME?.trim()) {
    return {
      configured: Boolean(sharedPassword()),
      mode: "single",
      detail: "All workers share LOAD_TEST_USERNAME.",
    };
  }
  if (process.env.LOAD_TEST_USER_PREFIX?.trim() || process.env.LOAD_TEST_USER_COUNT) {
    return {
      configured: Boolean(sharedPassword()),
      mode: "prefix",
      detail: `Workers rotate ${process.env.LOAD_TEST_USER_PREFIX?.trim() || "loadtest"}NNN with LOAD_TEST_PASSWORD.`,
    };
  }
  return {
    configured: false,
    mode: "none",
    detail: "No load test credentials configured.",
  };
}

export async function getLoadTestWorkerToken(workerId: number): Promise<string | null> {
  const staticToken = staticBearerToken();
  if (staticToken) return staticToken;

  const cached = tokenCache.get(workerId);
  if (cached) return cached;

  const username = resolveLoadTestUsername(workerId);
  const password = sharedPassword();
  if (!username || !password) return null;

  const user = await fetchUserCredentialsByUsername(username);
  if (!user || !user.password_hash) return null;

  if (!verifyPassword(password, user.password_hash)) return null;

  const state = await fetchUserAuthState(user.id);
  if (!state || !userAuthStateAllowsLogin(state)) return null;

  const token = await createAuthToken({
    id: user.id,
    username: user.username,
    displayName: user.display_name,
  });
  tokenCache.set(workerId, token);
  return token;
}

export function clearLoadTestAuthCache(): void {
  tokenCache.clear();
}

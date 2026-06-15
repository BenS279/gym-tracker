import { Platform } from "react-native";
import { resolveApiBaseUrl } from "../config/env";
import { isCoachPreviewActive } from "../lib/coachPreview";
import { coachPreviewApiFetch } from "../lib/coachPreviewMock";
import { getCoachPortalSlugFromHost } from "../lib/coachPortal";
import { withFetchHeaders } from "../lib/devDate";
import type { RefreshResponse } from "../lib/authTypes";
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  getStoredRefreshToken,
  setStoredAuthToken,
  setStoredRefreshToken,
} from "../lib/authStorage";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type AuthTokenGetter = () => Promise<string | null>;

let authTokenGetter: AuthTokenGetter | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function setAuthTokenGetter(getter: AuthTokenGetter): void {
  authTokenGetter = getter;
}

function resolveUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = resolveApiBaseUrl().replace(/\/$/, "");
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshToken = await getStoredRefreshToken();
      const body = refreshToken ? JSON.stringify({ refreshToken }) : "{}";
      const res = await fetch(resolveUrl("/auth/refresh"), {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        credentials: Platform.OS === "web" ? "include" : "same-origin",
        body,
      });
      if (!res.ok) return null;
      const data = (await res.json().catch(() => ({}))) as RefreshResponse;
      if (!data.token) return null;
      await setStoredAuthToken(data.token);
      if (data.refreshToken) {
        await setStoredRefreshToken(data.refreshToken);
      }
      return data.token;
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export interface FetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: FetchOptions = {},
  retried = false
): Promise<T> {
  if (isCoachPreviewActive()) {
    return coachPreviewApiFetch<T>(path, options);
  }

  const method = (options.method ?? "GET").toUpperCase();
  const devHeaders = await withFetchHeaders();
  const authToken = authTokenGetter ? await authTokenGetter() : null;
  const headers: Record<string, string> = {
    ...devHeaders,
    ...(options.headers as Record<string, string> | undefined),
  };

  const portalSlug = getCoachPortalSlugFromHost();
  if (portalSlug && !headers["X-Coach-Portal-Slug"] && !headers["x-coach-portal-slug"]) {
    headers["X-Coach-Portal-Slug"] = portalSlug;
  }

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  if (method !== "GET" && !headers["Content-Type"] && !headers["content-type"]) {
    headers["Content-Type"] = "application/json";
  }

  const init: RequestInit = {
    ...options,
    method,
    headers,
    credentials: Platform.OS === "web" ? "include" : "same-origin",
    body:
      options.body !== undefined
        ? typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body)
        : undefined,
  };

  const res = await fetch(resolveUrl(path), init);
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };

  if (res.status === 401 && !retried && !path.includes("/auth/login")) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiFetch<T>(path, options, true);
    }
    await clearStoredAuthToken();
  }

  if (!res.ok) {
    throw new ApiError(
      (data as { error?: string })?.error ?? "Request failed.",
      res.status
    );
  }

  return data;
}

export async function logoutApiSession(): Promise<void> {
  if (isCoachPreviewActive()) {
    await clearStoredAuthToken();
    return;
  }
  const refreshToken = await getStoredRefreshToken();
  try {
    await fetch(resolveUrl("/auth/logout"), {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      credentials: Platform.OS === "web" ? "include" : "same-origin",
      body: refreshToken ? JSON.stringify({ refreshToken }) : "{}",
    });
  } catch {
    /* ignore */
  }
  await clearStoredAuthToken();
}

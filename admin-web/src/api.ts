import {
  getAccessToken,
  refreshAccessToken,
  restoreSession,
  setAccessToken,
} from "./lib/authSession";

/** Production static site: /api/admin. Local Node server: /admin/api */
const API_BASE =
  import.meta.env.VITE_ADMIN_API_BASE ??
  (import.meta.env.PROD ? "/api/admin" : "/admin/api");

const AUTH_API_BASE = "/api/auth";

export function getToken(): string | null {
  return getAccessToken();
}

export function setToken(token: string | null): void {
  setAccessToken(token);
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { body?: unknown },
  retried = false
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.headers as Record<string, string>),
  };
  const token = getAccessToken() ?? (await restoreSession());
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: string | undefined;
  if (init?.body !== undefined && init.body !== null) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    body,
    credentials: "include",
  });

  if (res.status === 401 && !retried) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return apiFetch<T>(path, init, true);
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    const text = await res.text().catch(() => "");
    throw new Error(
      text.startsWith("<!")
        ? "Admin API returned HTML instead of JSON. Restart the server after pulling admin updates."
        : `Unexpected response (${res.status}).`
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data === "object" && data && "error" in data
        ? String((data as { error: string }).error)
        : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

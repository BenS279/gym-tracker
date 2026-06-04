/** Production: /api/coach. Local dev with API on :3000: /api/coach */
const COACH_API_BASE =
  import.meta.env.VITE_COACH_API_BASE ??
  (import.meta.env.PROD ? "/api/coach" : "/api/coach");

const AUTH_API_BASE = import.meta.env.PROD ? "/api/auth" : "/api/auth";

const TOKEN_KEY = "gym_coach_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function authLogin(username: string, password: string): Promise<{
  token: string;
  user: { id: string; username: string; displayName: string; role: string };
}> {
  const res = await fetch(`${AUTH_API_BASE}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data === "object" && data && "error" in data
        ? String((data as { error: string }).error)
        : `Login failed (${res.status})`
    );
  }
  const role = (data as { user?: { role?: string } }).user?.role;
  if (role !== "coach" && role !== "admin") {
    throw new Error("Coach or admin account required.");
  }
  return data as {
    token: string;
    user: { id: string; username: string; displayName: string; role: string };
  };
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { body?: unknown }
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.headers as Record<string, string>),
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: string | undefined;
  if (init?.body !== undefined && init.body !== null) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  }

  const res = await fetch(`${COACH_API_BASE}${path}`, {
    ...init,
    headers,
    body,
  });

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error(`Unexpected response (${res.status}).`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data === "object" && data && "error" in data
        ? String((data as { error: string }).error)
        : `Request failed (${res.status})`
    );
  }
  return data as T;
}

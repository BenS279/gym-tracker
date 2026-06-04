import type { CoachClient } from "./types/coach";

const COACH_API_BASE = import.meta.env.VITE_COACH_API_BASE ?? "/api/coach";
const AUTH_API_BASE = "/api/auth";

const TOKEN_KEY = "gym_coach_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error(`Unexpected response (${res.status}). Is the API running?`);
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

export async function authLogin(username: string, password: string): Promise<{
  token: string;
  user: { id: string; username: string; displayName: string; role: string };
}> {
  const res = await fetch(`${AUTH_API_BASE}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await parseJsonResponse<{
    token: string;
    user: { id: string; username: string; displayName: string; role: string };
  }>(res);
  if (data.user.role !== "coach" && data.user.role !== "admin") {
    throw new Error("Coach or admin account required.");
  }
  return data;
}

export async function authMe(): Promise<{
  user: { id: string; username: string; displayName: string; role: string };
}> {
  const token = getToken();
  if (!token) throw new Error("Not signed in.");
  const res = await fetch(`${AUTH_API_BASE}/me`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonResponse<{
    user: { id: string; username: string; displayName: string; role: string };
  }>(res);
  if (data.user.role !== "coach" && data.user.role !== "admin") {
    throw new Error("Coach or admin account required.");
  }
  return data;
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

  const res = await fetch(`${COACH_API_BASE}${path}`, { ...init, headers, body });
  return parseJsonResponse<T>(res);
}

export function fetchClients(opts?: {
  attention?: boolean;
  q?: string;
}): Promise<{ clients: CoachClient[] }> {
  const params = new URLSearchParams();
  if (opts?.attention) params.set("attention", "1");
  if (opts?.q) params.set("q", opts.q);
  const qs = params.toString();
  return apiFetch(`/clients${qs ? `?${qs}` : ""}`);
}

export function fetchClient(clientId: string): Promise<{ client: CoachClient }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}`);
}

export function createClient(body: {
  username: string;
  displayName?: string;
  password?: string;
  coachManagesPlans?: boolean;
}): Promise<{ client: CoachClient }> {
  return apiFetch("/clients", { method: "POST", body });
}

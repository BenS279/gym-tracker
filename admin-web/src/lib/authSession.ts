const AUTH_API_BASE = "/api/auth";

let accessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

async function requestRefresh(): Promise<string | null> {
  const res = await fetch(`${AUTH_API_BASE}/refresh`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as { token?: string };
  if (typeof data.token === "string" && data.token) {
    accessToken = data.token;
    return accessToken;
  }
  return null;
}

export async function restoreSession(): Promise<string | null> {
  if (accessToken) return accessToken;
  return requestRefresh();
}

export async function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = requestRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export async function logoutSession(): Promise<void> {
  accessToken = null;
  await fetch(`${AUTH_API_BASE}/logout`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: "{}",
  }).catch(() => {});
}

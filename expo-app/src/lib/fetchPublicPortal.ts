import { resolveApiBaseUrl } from "../config/env";
import {
  getCoachPortalSlugFromHost,
  type PublicCoachPortalResponse,
} from "./coachPortal";

export async function fetchPublicCoachPortal(): Promise<PublicCoachPortalResponse> {
  const slug = getCoachPortalSlugFromHost();
  const base = resolveApiBaseUrl().replace(/\/$/, "");
  const query = slug && typeof window !== "undefined"
    ? (() => {
        const host = window.location.hostname.toLowerCase();
        if (host === "localhost" || host === "127.0.0.1") {
          return `?slug=${encodeURIComponent(slug)}`;
        }
        return "";
      })()
    : "";
  const res = await fetch(`${base}/public/portal${query}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    credentials: "include",
  });
  const data = (await res.json().catch(() => ({}))) as PublicCoachPortalResponse & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error ?? "Coach portal not found.");
  }
  return data;
}

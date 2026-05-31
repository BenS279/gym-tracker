import { API_BASE_URL } from "../config/env";

/** Full URL of the admin SPA (served by the API server). */
export function adminPanelUrl(): string {
  const root = API_BASE_URL.replace(/\/$/, "");
  return process.env.EXPO_PUBLIC_ADMIN_URL ?? `${root}/admin/`;
}

import { Platform, Linking } from "react-native";
import { API_BASE_URL } from "../config/env";
const EXPO_DEV_PORTS = new Set(["8081", "19006", "8082", "19000"]);
const DEFAULT_ADMIN_DEV_PORT = "5174";

function normalizeAdminUrl(url: string): string {
  return url.endsWith("/") ? url : `${url}/`;
}

function apiAdminUrl(): string {
  const root = API_BASE_URL.replace(/\/$/, "").replace(/\/api$/, "");
  return `${root}/admin/`;
}

function isExpoWebDev(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  if (!__DEV__) return false;
  return EXPO_DEV_PORTS.has(window.location.port);
}

function isLocalhost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

function adminDevPort(): string {
  return process.env.EXPO_PUBLIC_ADMIN_DEV_PORT || DEFAULT_ADMIN_DEV_PORT;
}

/** Vite admin dev server URL — LAN-aware when Expo is opened via machine IP. */
function viteDevAdminUrl(): string {
  if (typeof window === "undefined") {
    return `http://127.0.0.1:${adminDevPort()}/admin/`;
  }

  const hostname = isLocalhost(window.location.hostname)
    ? "127.0.0.1"
    : window.location.hostname;

  return `http://${hostname}:${adminDevPort()}/admin/`;
}

/** Admin SPA URL for iframes/links — avoids same-origin loop on Expo dev (:8081). */
export function adminPanelUrl(): string {
  // Production web: always same-origin /admin/ (ignore EXPO_PUBLIC_ADMIN_URL to prevent loops).
  if (Platform.OS === "web" && typeof window !== "undefined" && !__DEV__) {
    return `${window.location.origin}/admin/`;
  }

  if (process.env.EXPO_PUBLIC_ADMIN_URL) {
    return normalizeAdminUrl(process.env.EXPO_PUBLIC_ADMIN_URL);
  }

  if (isExpoWebDev()) {
    return normalizeAdminUrl(viteDevAdminUrl());
  }

  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `${window.location.origin}/admin/`;
  }

  return apiAdminUrl();
}

/** Open bundled admin (prod web) or dev Vite/API admin without an Expo /admin route. */
export function openAdminPanel(): void {
  const url = adminPanelUrl();
  if (Platform.OS === "web" && typeof window !== "undefined") {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  void Linking.openURL(url);
}
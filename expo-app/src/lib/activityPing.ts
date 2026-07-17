import { AppState, type AppStateStatus } from "react-native";
import { apiFetch } from "../api/client";
import { notifyNotificationRefresh } from "./notificationRefresh";

const PING_INTERVAL_MS = 2 * 60 * 1000;

/** Tell the server the member app is in use (updates last_active_at, throttled server-side). */
export function startActivityPing(): () => void {
  let interval: ReturnType<typeof setInterval> | undefined;

  const ping = () => {
    void apiFetch("/auth/ping", { method: "POST" })
      .then(() => {
        notifyNotificationRefresh();
      })
      .catch(() => {
        /* offline or logged out — ignore */
      });
  };

  const onAppState = (state: AppStateStatus) => {
    if (state === "active") {
      ping();
      if (!interval) {
        interval = setInterval(ping, PING_INTERVAL_MS);
      }
    } else if (interval) {
      clearInterval(interval);
      interval = undefined;
    }
  };

  const sub = AppState.addEventListener("change", onAppState);
  if (AppState.currentState === "active") {
    onAppState("active");
  }

  return () => {
    if (interval) clearInterval(interval);
    sub.remove();
  };
}

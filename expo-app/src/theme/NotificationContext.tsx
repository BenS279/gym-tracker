import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AppState, Platform } from "react-native";
import { router, usePathname } from "expo-router";
import { apiFetch } from "../api/client";
import { subscribeNotificationRefresh } from "../lib/notificationRefresh";
import {
  getWebPushStatus,
  isWebPushSupported,
  registerWebPush,
  subscribeServiceWorkerMessages,
} from "../lib/webPush";
import { useAuth } from "./AuthContext";

interface NotificationContextValue {
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
  openNotifications: () => Promise<void>;
  clearUnreadCount: () => void;
  webPushStatus: ReturnType<typeof getWebPushStatus>;
  enableWebPush: () => Promise<"granted" | "denied" | "unsupported" | "skipped">;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

const POLL_MS = 30_000;

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);
  const [webPushStatus, setWebPushStatus] = useState(getWebPushStatus());

  const refreshUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await apiFetch<{ unreadCount: number }>("/notifications.php?limit=1");
      setUnreadCount(data.unreadCount);
    } catch {
      /* offline or logged out */
    }
  }, [user]);

  const clearUnreadCount = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const openNotifications = useCallback(async () => {
    if (user && unreadCount > 0) {
      try {
        await apiFetch("/notifications.php", { method: "PATCH", body: { all: true } });
      } catch {
        /* still navigate */
      }
      setUnreadCount(0);
    }
    router.push("/notifications");
  }, [user, unreadCount]);

  const enableWebPush = useCallback(async () => {
    const result = await registerWebPush({ requestPermission: true });
    setWebPushStatus(getWebPushStatus());
    return result;
  }, []);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    void refreshUnreadCount();

    const interval = setInterval(() => {
      void refreshUnreadCount();
    }, POLL_MS);

    const unsubRefresh = subscribeNotificationRefresh(() => {
      void refreshUnreadCount();
    });

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshUnreadCount();
      }
    });

    let removeVisibility: (() => void) | undefined;
    let removeSwMessages: (() => void) | undefined;
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const onVisible = () => {
        if (document.visibilityState === "visible") {
          void refreshUnreadCount();
        }
      };
      document.addEventListener("visibilitychange", onVisible);
      window.addEventListener("focus", onVisible);
      removeVisibility = () => {
        document.removeEventListener("visibilitychange", onVisible);
        window.removeEventListener("focus", onVisible);
      };

      removeSwMessages = subscribeServiceWorkerMessages(() => {
        void refreshUnreadCount();
      });

      if (isWebPushSupported()) {
        void registerWebPush().then(() => {
          setWebPushStatus(getWebPushStatus());
        });
      }
    }

    return () => {
      clearInterval(interval);
      unsubRefresh();
      sub.remove();
      removeVisibility?.();
      removeSwMessages?.();
    };
  }, [user, refreshUnreadCount]);

  useEffect(() => {
    if (user) {
      void refreshUnreadCount();
    }
  }, [pathname, user, refreshUnreadCount]);

  const value = useMemo(
    () => ({
      unreadCount,
      refreshUnreadCount,
      openNotifications,
      clearUnreadCount,
      webPushStatus,
      enableWebPush,
    }),
    [unreadCount, refreshUnreadCount, openNotifications, clearUnreadCount, webPushStatus, enableWebPush]
  );

  return (
    <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications must be used within NotificationProvider");
  }
  return ctx;
}

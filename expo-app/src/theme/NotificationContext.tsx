import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AppState } from "react-native";
import { router } from "expo-router";
import { apiFetch } from "../api/client";
import { useAuth } from "./AuthContext";

interface NotificationContextValue {
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
  openNotifications: () => Promise<void>;
  clearUnreadCount: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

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

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    void refreshUnreadCount();

    const interval = setInterval(() => {
      void refreshUnreadCount();
    }, 60_000);

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshUnreadCount();
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [user, refreshUnreadCount]);

  const value = useMemo(
    () => ({
      unreadCount,
      refreshUnreadCount,
      openNotifications,
      clearUnreadCount,
    }),
    [unreadCount, refreshUnreadCount, openNotifications, clearUnreadCount]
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

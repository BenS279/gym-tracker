import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { authLogin, authMe, getToken, setToken } from "./api";
import { consumeAdminHandoff } from "./lib/adminHandoff";
import {
  COACH_BILLING_INACTIVE_EVENT,
  type CoachSubscriptionAccess,
} from "./lib/billingAccess";
import { logoutSession, restoreSession } from "./lib/authSession";

export interface CoachUser {
  id: string;
  username: string;
  displayName: string;
  role: "coach" | "admin";
  coachCode?: string | null;
  email?: string | null;
  subscription?: CoachSubscriptionAccess | null;
}

interface AuthContextValue {
  user: CoachUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toCoachUser(u: {
  id: string;
  username: string;
  displayName: string;
  role: string;
  coachCode?: string | null;
  email?: string | null;
  subscription?: CoachSubscriptionAccess | null;
}): CoachUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role as "coach" | "admin",
    coachCode: u.coachCode ?? null,
    email: u.email ?? null,
    subscription: u.subscription ?? null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CoachUser | null>(null);
  const [loading, setLoading] = useState(true);
  const coachCodeRetryRef = useRef(false);

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      await restoreSession();
    }
    if (!getToken()) {
      setUser(null);
      return;
    }
    try {
      const data = await authMe();
      setUser(toCoachUser(data.user));
    } catch {
      setToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const onBillingInactive = (event: Event) => {
      const reason = (event as CustomEvent<{ reason?: string }>).detail?.reason?.trim();
      setUser((prev) => {
        if (!prev || prev.role !== "coach") return prev;
        return {
          ...prev,
          subscription: {
            status: prev.subscription?.status ?? "past_due",
            accessAllowed: false,
            blockedReason: reason || "Subscription has expired. Renew now.",
            billingLive: prev.subscription?.billingLive ?? true,
            trialEndsAt: null,
            subscriptionRenewsAt: prev.subscription?.subscriptionRenewsAt ?? null,
          },
        };
      });
    };
    window.addEventListener(COACH_BILLING_INACTIVE_EVENT, onBillingInactive);
    return () => window.removeEventListener(COACH_BILLING_INACTIVE_EVENT, onBillingInactive);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const handoff = consumeAdminHandoff();
        if (handoff) {
          setToken(handoff.token);
          setUser(toCoachUser(handoff.user));
          await refreshUser();
          return;
        }
        await refreshUser();
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshUser]);

  useEffect(() => {
    if (loading || !user || user.role !== "coach" || user.coachCode || coachCodeRetryRef.current) {
      return;
    }
    coachCodeRetryRef.current = true;
    void refreshUser();
  }, [loading, user, refreshUser]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await authLogin(username, password);
    setToken(data.token);
    await refreshUser();
  }, [refreshUser]);

  const logout = useCallback(() => {
    coachCodeRetryRef.current = false;
    void logoutSession();
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

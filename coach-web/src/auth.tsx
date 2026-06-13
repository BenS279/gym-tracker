import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authLogin, authMe, getToken, setToken } from "./api";
import { consumeAdminHandoff } from "./lib/adminHandoff";
import { logoutSession, restoreSession } from "./lib/authSession";

export interface CoachUser {
  id: string;
  username: string;
  displayName: string;
  role: "coach" | "admin";
  coachCode?: string | null;
  email?: string | null;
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
}): CoachUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role as "coach" | "admin",
    coachCode: u.coachCode ?? null,
    email: u.email ?? null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CoachUser | null>(null);
  const [loading, setLoading] = useState(true);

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
    void (async () => {
      try {
        const handoff = consumeAdminHandoff();
        if (handoff) {
          setToken(handoff.token);
          setUser(toCoachUser(handoff.user));
          return;
        }
        await refreshUser();
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshUser]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await authLogin(username, password);
    setToken(data.token);
    setUser(toCoachUser(data.user));
  }, []);

  const logout = useCallback(() => {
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

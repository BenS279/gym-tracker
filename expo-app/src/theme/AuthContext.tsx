import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiFetch, setAuthTokenGetter } from "../api/client";
import { notifyAuthSessionChanged } from "../lib/authEvents";
import { clearStoredAuthToken, getStoredAuthToken, setStoredAuthToken } from "../lib/authStorage";
import type { AuthUser, LoginResponse, MeResponse } from "../lib/authTypes";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = await getStoredAuthToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const data = await apiFetch<MeResponse>("/auth/me");
      setUser(data.user);
    } catch {
      await clearStoredAuthToken();
      setUser(null);
      notifyAuthSessionChanged();
    }
  }, []);

  useEffect(() => {
    setAuthTokenGetter(getStoredAuthToken);
    (async () => {
      try {
        await refreshUser();
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshUser]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await apiFetch<LoginResponse>("/auth/login", {
      method: "POST",
      body: { username, password },
    });
    await setStoredAuthToken(data.token);
    setUser({
      ...data.user,
      mustResetPassword: data.mustResetPassword ?? data.user.mustResetPassword ?? false,
    });
    notifyAuthSessionChanged();
  }, []);

  const logout = useCallback(async () => {
    await clearStoredAuthToken();
    setUser(null);
    notifyAuthSessionChanged();
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, refreshUser }),
    [user, loading, login, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

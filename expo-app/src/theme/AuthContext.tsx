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
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  setStoredAuthToken,
  setStoredRefreshToken,
} from "../lib/authStorage";
import { logoutApiSession } from "../api/client";
import type { AuthUser, LoginResponse, MeResponse } from "../lib/authTypes";
import { startActivityPing } from "../lib/activityPing";
import { applyDevCoachingOverlay, loadDevCoaching } from "../lib/devCoaching";
import { isCoachPreviewActive } from "../lib/coachPreview";
import { COACH_PREVIEW_DEMO_USER } from "../lib/coachPreviewMock";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Re-apply Advanced → coaching override on top of the last /auth/me payload. */
  refreshDevCoaching: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const apiUserRef = React.useRef<AuthUser | null>(null);

  const applyUserFromApi = useCallback(async (apiUser: AuthUser | null) => {
    apiUserRef.current = apiUser;
    if (!apiUser) {
      setUser(null);
      return;
    }
    if (isCoachPreviewActive()) {
      setUser(apiUser);
      return;
    }
    const dev = await loadDevCoaching();
    setUser(applyDevCoachingOverlay(apiUser, dev));
  }, []);

  const refreshDevCoaching = useCallback(async () => {
    const apiUser = apiUserRef.current;
    if (!apiUser) return;
    const dev = await loadDevCoaching();
    setUser(applyDevCoachingOverlay(apiUser, dev));
  }, []);

  const refreshUser = useCallback(async () => {
    if (isCoachPreviewActive()) {
      await applyUserFromApi(COACH_PREVIEW_DEMO_USER);
      return;
    }
    const token = await getStoredAuthToken();
    if (!token) {
      await applyUserFromApi(null);
      return;
    }
    try {
      const data = await apiFetch<MeResponse>("/auth/me");
      await applyUserFromApi(data.user);
    } catch {
      await clearStoredAuthToken();
      await applyUserFromApi(null);
      notifyAuthSessionChanged();
    }
  }, [applyUserFromApi]);

  useEffect(() => {
    setAuthTokenGetter(async () => {
      if (isCoachPreviewActive()) return null;
      return getStoredAuthToken();
    });
    (async () => {
      try {
        await refreshUser();
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshUser]);

  useEffect(() => {
    if (isCoachPreviewActive()) return;
    if (!user || user.mustResetPassword) return;
    return startActivityPing();
  }, [user?.id, user?.mustResetPassword]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await apiFetch<LoginResponse>("/auth/login", {
      method: "POST",
      body: { username, password, client: "native" },
    });
    await setStoredAuthToken(data.token);
    if (data.refreshToken) {
      await setStoredRefreshToken(data.refreshToken);
    }
    await applyUserFromApi({
      ...data.user,
      mustResetPassword: data.mustResetPassword ?? data.user.mustResetPassword ?? false,
    });
    notifyAuthSessionChanged();
  }, [applyUserFromApi]);

  const logout = useCallback(async () => {
    await logoutApiSession();
    setUser(null);
    notifyAuthSessionChanged();
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, refreshUser, refreshDevCoaching }),
    [user, loading, login, logout, refreshUser, refreshDevCoaching]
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

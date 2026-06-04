import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authLogin, getToken, setToken } from "./api";

export interface CoachUser {
  id: string;
  username: string;
  displayName: string;
  role: "coach" | "admin";
}

interface AuthContextValue {
  user: CoachUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CoachUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const payload = JSON.parse(atob(token.split(".")[1] ?? ""));
      setUser({
        id: payload.sub,
        username: payload.username ?? "",
        displayName: payload.displayName ?? payload.sub,
        role: "coach",
      });
    } catch {
      setToken(null);
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const data = await authLogin(username, password);
    setToken(data.token);
    setUser({
      id: data.user.id,
      username: data.user.username,
      displayName: data.user.displayName,
      role: data.user.role as "coach" | "admin",
    });
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

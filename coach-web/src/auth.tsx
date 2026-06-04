import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { COACH_USER } from "./mock/data";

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

const STORAGE_KEY = "gym_coach_ui_session";

const AuthContext = createContext<AuthContextValue | null>(null);

function loadSession(): CoachUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CoachUser;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CoachUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUser(loadSession());
    setLoading(false);
  }, []);

  const login = useCallback(async (_username: string, _password: string) => {
    await new Promise((r) => setTimeout(r, 400));
    const session: CoachUser = {
      id: COACH_USER.id,
      username: COACH_USER.username,
      displayName: COACH_USER.displayName,
      role: "coach",
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    setUser(session);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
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

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "../api/client";
import type { CoachClientAppConfig } from "../lib/clientAppConfig";
import { isCoachPreviewActive, readCoachPreviewConfig } from "../lib/coachPreview";
import { useAuth } from "./AuthContext";

const CONFIG_CACHE_KEY = "gymTracker.clientAppConfig.v1";

interface ClientAppContextValue {
  coached: boolean;
  config: CoachClientAppConfig | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

const ClientAppContext = createContext<ClientAppContextValue | null>(null);

async function readCachedConfig(): Promise<CoachClientAppConfig | null> {
  try {
    const raw = await AsyncStorage.getItem(CONFIG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CoachClientAppConfig;
    return parsed?.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

export function ClientAppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [coached, setCoached] = useState(false);
  const [config, setConfig] = useState<CoachClientAppConfig | null>(null);
  const [loading, setLoading] = useState(false);

  const applyPreviewConfig = useCallback(() => {
    const preview = readCoachPreviewConfig();
    setCoached(Boolean(preview));
    setConfig(preview);
  }, []);

  useEffect(() => {
    if (isCoachPreviewActive()) {
      applyPreviewConfig();
      const onMessage = (event: MessageEvent) => {
        if (event.data?.type === "coachPreviewUpdate") {
          applyPreviewConfig();
        }
      };
      window.addEventListener("message", onMessage);
      return () => window.removeEventListener("message", onMessage);
    }
    if (user) return;
    void readCachedConfig().then((cached) => {
      if (cached) setConfig(cached);
    });
  }, [user, applyPreviewConfig]);

  const refresh = useCallback(async () => {
    if (isCoachPreviewActive()) {
      applyPreviewConfig();
      return;
    }
    if (!user) {
      setCoached(false);
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{ coached: boolean; config: CoachClientAppConfig }>(
        "/client-app-config.php"
      );
      setCoached(Boolean(data.coached));
      setConfig(data.config ?? null);
      if (data.coached && data.config) {
        await AsyncStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify(data.config));
      } else {
        await AsyncStorage.removeItem(CONFIG_CACHE_KEY);
      }
    } catch {
      setCoached(false);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ coached, config, loading, refresh }),
    [coached, config, loading, refresh]
  );

  return <ClientAppContext.Provider value={value}>{children}</ClientAppContext.Provider>;
}

export function useClientApp(): ClientAppContextValue {
  const ctx = useContext(ClientAppContext);
  if (!ctx) {
    throw new Error("useClientApp must be used within ClientAppProvider");
  }
  return ctx;
}

export function useClientAppBranding(): {
  appName: string;
  logoDataUrl: string | null;
} {
  const { config } = useClientApp();
  return {
    appName: config?.branding.appName ?? "YourPT.app",
    logoDataUrl: config?.branding.logoDataUrl ?? null,
  };
}

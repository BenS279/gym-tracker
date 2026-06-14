import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "../api/client";
import { applyWebHomeScreenBranding } from "../lib/applyWebHomeScreenBranding";
import type { CoachClientAppConfig } from "../lib/clientAppConfig";
import { defaultHeaderElements, normalizeHeaderConfig } from "../lib/headerLayout";
import { fetchPublicCoachPortal } from "../lib/fetchPublicPortal";
import { getCoachPortalSlugFromHost, isCoachPortalHost } from "../lib/coachPortal";
import { isCoachPreviewActive, readCoachPreviewConfig } from "../lib/coachPreview";
import { useAuth } from "./AuthContext";

const CONFIG_CACHE_KEY = "gymTracker.clientAppConfig.v1";

function portalConfigCacheKey(slug: string): string {
  return `gymTracker.portalConfig.${slug}.v1`;
}

interface ClientAppContextValue {
  coached: boolean;
  config: CoachClientAppConfig | null;
  loading: boolean;
  portalSlug: string | null;
  portalError: string | null;
  isCoachPortal: boolean;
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
  const [portalError, setPortalError] = useState<string | null>(null);
  const portalSlug = getCoachPortalSlugFromHost();
  const isCoachPortal = isCoachPortalHost();

  const applyPreviewConfig = useCallback(() => {
    const preview = readCoachPreviewConfig();
    setCoached(Boolean(preview));
    setConfig(preview);
    setPortalError(null);
  }, []);

  const loadPortalConfig = useCallback(async () => {
    if (!isCoachPortalHost()) return false;
    setLoading(true);
    setPortalError(null);
    try {
      const data = await fetchPublicCoachPortal();
      setCoached(true);
      setConfig(data.config);
      if (portalSlug) {
        await AsyncStorage.setItem(portalConfigCacheKey(portalSlug), JSON.stringify(data.config));
      }
      return true;
    } catch (err) {
      setCoached(false);
      setConfig(null);
      setPortalError(err instanceof Error ? err.message : "Coach portal not found.");
      return false;
    } finally {
      setLoading(false);
    }
  }, [portalSlug]);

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
    if (isCoachPortalHost()) {
      void (async () => {
        if (portalSlug) {
          try {
            const raw = await AsyncStorage.getItem(portalConfigCacheKey(portalSlug));
            if (raw) {
              const parsed = JSON.parse(raw) as CoachClientAppConfig;
              if (parsed?.version === 1) {
                setConfig(parsed);
                setCoached(true);
              }
            }
          } catch {
            /* ignore */
          }
        }
        await loadPortalConfig();
      })();
      return;
    }
    if (user) return;
    void readCachedConfig().then((cached) => {
      if (cached) setConfig(cached);
    });
  }, [user, applyPreviewConfig, loadPortalConfig, portalSlug]);

  const refresh = useCallback(async () => {
    if (isCoachPreviewActive()) {
      applyPreviewConfig();
      return;
    }
    if (isCoachPortalHost()) {
      await loadPortalConfig();
      if (!user) return;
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
      setPortalError(null);
    } catch {
      setCoached(false);
    } finally {
      setLoading(false);
    }
  }, [user, applyPreviewConfig, loadPortalConfig]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (Platform.OS !== "web" || !config) return;
    const branding = config.branding;
    const theme = config.theme;
    applyWebHomeScreenBranding({
      appName: branding.appName ?? "YourPT.app",
      homeScreenName: branding.homeScreen?.name ?? branding.appName ?? "YourPT",
      homeScreenIconDataUrl: branding.homeScreen?.iconDataUrl ?? null,
      logoDataUrl: branding.logoDataUrl ?? null,
      themeColor: theme?.backgroundColor || (theme?.mode === "light" ? "#f6f7fb" : "#0b0f19"),
      backgroundColor: theme?.backgroundColor || (theme?.mode === "light" ? "#f6f7fb" : "#0b0f19"),
    });
  }, [config]);

  const value = useMemo(
    () => ({
      coached,
      config,
      loading,
      portalSlug,
      portalError,
      isCoachPortal,
      refresh,
    }),
    [coached, config, loading, portalSlug, portalError, isCoachPortal, refresh]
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

const DEFAULT_HEADER: CoachClientAppConfig["header"] = {
  title: "",
  elements: defaultHeaderElements(),
};

export function useClientAppHeader(): CoachClientAppConfig["header"] {
  const { config } = useClientApp();
  if (!config?.header) return DEFAULT_HEADER;
  return normalizeHeaderConfig(config.header, config.branding.appName ?? "YourPT.app");
}

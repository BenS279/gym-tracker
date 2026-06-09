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
import { useAuth } from "./AuthContext";
import { useClientApp } from "./ClientAppContext";
import { isCoachPortalHost } from "../lib/coachPortal";
import {
  isCoachPreviewActive,
  readCoachPreviewConfig,
  readCoachPreviewThemeMode,
} from "../lib/coachPreview";
import {
  defaultSettings,
  normalizeSettings,
  resolveTheme,
  ThemePreset,
  ThemeSettings,
} from "./colors";

const STORAGE_KEY_PREFIX = "gymTracker.theme.v1";

function themeStorageKey(userId: string | undefined): string {
  return userId ? `${STORAGE_KEY_PREFIX}.${userId}` : STORAGE_KEY_PREFIX;
}

interface ThemeContextValue {
  settings: ThemeSettings;
  colors: ThemePreset;
  setMode: (mode: "dark" | "light") => void;
  applySettings: (next: ThemeSettings) => Promise<void>;
  saveSettings: (next: ThemeSettings) => Promise<void>;
  refreshFromApi: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { config: portalConfig } = useClientApp();
  const [settings, setSettings] = useState<ThemeSettings>(defaultSettings());

  const applySettings = useCallback(
    async (next: ThemeSettings) => {
      setSettings(next);
      try {
        const key = themeStorageKey(user?.id);
        await AsyncStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [user?.id]
  );

  const refreshFromApi = useCallback(async () => {
    if (!user) return;
    try {
      const appConfig = await apiFetch<{
        coached?: boolean;
        config?: { theme?: unknown };
      }>("/client-app-config.php");
      if (appConfig.coached && appConfig.config?.theme) {
        await applySettings(normalizeSettings(appConfig.config.theme));
        return;
      }
      const data = await apiFetch<{ theme?: unknown }>("/theme.php", { method: "GET" });
      await applySettings(normalizeSettings(data.theme));
    } catch {
      /* keep cached */
    }
  }, [applySettings, user]);

  const applyPreviewTheme = useCallback(async () => {
    const preview = readCoachPreviewConfig();
    const modeOverride = readCoachPreviewThemeMode();
    if (!preview?.theme) {
      setSettings(defaultSettings());
      return;
    }
    await applySettings(
      normalizeSettings({
        ...preview.theme,
        mode: modeOverride ?? preview.theme.mode,
      })
    );
  }, [applySettings]);

  useEffect(() => {
    if (isCoachPreviewActive()) {
      void applyPreviewTheme();
      const onMessage = (event: MessageEvent) => {
        if (event.data?.type === "coachPreviewUpdate") {
          void applyPreviewTheme();
        }
      };
      window.addEventListener("message", onMessage);
      return () => window.removeEventListener("message", onMessage);
    }
    if (!user) {
      if (isCoachPortalHost() && portalConfig?.theme) {
        void applySettings(normalizeSettings(portalConfig.theme));
        return;
      }
      setSettings(defaultSettings());
      return;
    }
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(themeStorageKey(user.id));
        if (raw) {
          setSettings(normalizeSettings(JSON.parse(raw)));
        } else {
          setSettings(defaultSettings());
        }
      } catch {
        setSettings(defaultSettings());
      }
      refreshFromApi();
    })();
  }, [user, refreshFromApi, portalConfig?.theme, applySettings]);

  const setMode = useCallback(
    (mode: "dark" | "light") => {
      applySettings({ ...settings, mode });
    },
    [applySettings, settings]
  );

  const saveSettings = useCallback(
    async (next: ThemeSettings) => {
      const normalized = normalizeSettings(next);
      const data = await apiFetch<{ theme?: unknown }>("/theme.php", {
        method: "POST",
        body: normalized,
      });
      await applySettings(normalizeSettings(data.theme ?? normalized));
    },
    [applySettings]
  );

  const colors = useMemo(() => resolveTheme(settings), [settings]);

  const value = useMemo(
    () => ({ settings, colors, setMode, applySettings, saveSettings, refreshFromApi }),
    [settings, colors, setMode, applySettings, saveSettings, refreshFromApi]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}

export function useColors(): ThemePreset {
  return useTheme().colors;
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../../src/api/client";
import { computeStreak } from "../../src/lib/homeStreak";
import type { DailyLogEntry } from "../../src/lib/homeStreak";
import {
  DEFAULT_HOME_SECTIONS,
  isNavIconColor,
  MODULE_ROUTES,
  sortClientAppModules,
} from "../../src/lib/clientAppConfig";
import { onAuthSessionChanged } from "../../src/lib/authEvents";
import { onStreakShouldRefresh } from "../../src/lib/streakEvents";
import { AppHeader } from "../../src/components/AppHeader";
import { NavCard } from "../../src/components/NavCard";
import { Screen } from "../../src/components/Screen";
import { StreakCard } from "../../src/components/StreakCard";
import { useAuth } from "../../src/theme/AuthContext";
import { useClientApp } from "../../src/theme/ClientAppContext";
import { useColors } from "../../src/theme/ThemeContext";

export default function HomeScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const { config } = useClientApp();
  const [streak, setStreak] = useState(0);
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const hasLoadedRef = useRef(false);

  const loadStreak = useCallback(async (options?: { silent?: boolean }) => {
    if (!user) {
      setStreak(0);
      setCheckedInToday(false);
      setLoading(false);
      return;
    }
    const silent = options?.silent === true && hasLoadedRef.current;
    if (!silent) {
      setLoading(true);
    }
    setLoadError(false);
    try {
      const data = await apiFetch<{ entries: DailyLogEntry[] }>("/daily-log.php");
      const result = await computeStreak(data.entries || []);
      setStreak(result.streak);
      setCheckedInToday(result.checkedInToday);
      hasLoadedRef.current = true;
    } catch {
      setStreak(0);
      setCheckedInToday(false);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadStreak({ silent: hasLoadedRef.current });
    }, [loadStreak])
  );

  useEffect(() => {
    return onStreakShouldRefresh(() => {
      loadStreak({ silent: true });
    });
  }, [loadStreak]);

  useEffect(() => {
    hasLoadedRef.current = false;
    return onAuthSessionChanged(() => {
      hasLoadedRef.current = false;
      loadStreak();
    });
  }, [loadStreak]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") {
      return;
    }
    const onPageShow = () => {
      loadStreak({ silent: hasLoadedRef.current });
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [loadStreak]);

  const sections = useMemo(() => {
    const modules = sortClientAppModules(config?.modules ?? []).filter(
      (m) => m.enabled && m.key !== "daily_checkin"
    );
    if (!modules.length) {
      return DEFAULT_HOME_SECTIONS;
    }
    const sectionDefs = config?.sections?.length
      ? config.sections
      : DEFAULT_HOME_SECTIONS.map((s) => ({ id: s.id, title: s.title }));
    return sectionDefs
      .map((section) => ({
        id: section.id,
        title: section.title,
        modules: modules
          .filter((m) => m.sectionId === section.id)
          .map((m) => ({
            key: m.key,
            label: m.label,
            subtitle: m.subtitle,
            icon: m.icon,
            iconColor: isNavIconColor(m.iconColor) ? m.iconColor : "violet",
          })),
      }))
      .filter((section) => section.modules.length > 0);
  }, [config]);

  const showStreak =
    !config?.modules?.length ||
    config.modules.find((m) => m.key === "daily_checkin")?.enabled !== false;
  const compact = config?.layout === "compact";
  const minimal = config?.layout === "minimal";

  return (
    <Screen centered>
      <AppHeader dashboard />

      {showStreak ? (
        <StreakCard
          streak={streak}
          checkedInToday={checkedInToday}
          loading={loading}
          error={loadError}
        />
      ) : null}

      {sections.map((section) => (
        <View key={section.id} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
          <View style={styles.nav}>
            {section.modules.map((mod) => {
              const route = MODULE_ROUTES[mod.key];
              if (!route) return null;
              return (
                <NavCard
                  key={mod.key}
                  href={route.href}
                  title={mod.label}
                  description={minimal ? "" : mod.subtitle}
                  icon={mod.icon as keyof typeof Ionicons.glyphMap}
                  iconColor={mod.iconColor}
                  compact={compact}
                />
              );
            })}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.02,
    marginBottom: 0,
  },
  nav: { gap: 10 },
});

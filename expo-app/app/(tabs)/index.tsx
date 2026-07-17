import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../../src/api/client";
import { computeStreak } from "../../src/lib/homeStreak";
import type { DailyLogEntry } from "../../src/lib/homeStreak";
import {
  DEFAULT_HOME_SECTIONS,
  isHomeModule,
  isNavIconColor,
  isStandaloneHomeModule,
  isWidgetModule,
  MODULE_ROUTES,
  normalizeHomeModules,
  resolveHomeLayoutStyle,
  resolveModuleLayoutStyle,
  resolveModuleDisplayScale,
  type ModuleDisplayScale,
  weeklyNestedInDaily,
  shouldShowNestedWeeklyButton,
  type ClientAppLayout,
  type ClientAppModule,
  type ClientAppModuleKey,
} from "../../src/lib/clientAppConfig";
import { layoutSectionModules } from "../../src/lib/homeLayout";
import { onAuthSessionChanged } from "../../src/lib/authEvents";
import { onStreakShouldRefresh } from "../../src/lib/streakEvents";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { NavCard } from "../../src/components/NavCard";
import { Screen } from "../../src/components/Screen";
import { DailyCheckInWidget } from "../../src/components/home/DailyCheckInWidget";
import { CheckInButton, CheckInButtonStack } from "../../src/components/home/CheckInButton";
import { WaterIntakeWidget } from "../../src/components/home/WaterIntakeWidget";
import { useAuth } from "../../src/theme/AuthContext";
import { useClientApp } from "../../src/theme/ClientAppContext";
import { useColors } from "../../src/theme/ThemeContext";
import { loadWeeklyConfig } from "../../src/lib/weeklyFormConfig";

function weeklyButtonVariant(
  nestedWeekly: ClientAppModule | null
): "primary" | "minimal" {
  if (!nestedWeekly) return "minimal";
  return (nestedWeekly.widgetDisplay ?? "full") === "button" ? "primary" : "minimal";
}

function usesHomeDefaultModuleLayout(mod: Pick<ClientAppModule, "moduleLayout">): boolean {
  return (mod.moduleLayout ?? "inherit") === "inherit";
}

function stackedHalfWidthWidgetButton(
  mod: ClientAppModule,
  sideBySide: boolean
): boolean {
  return (
    sideBySide &&
    usesHomeDefaultModuleLayout(mod) &&
    (mod.widgetDisplay ?? "full") === "button"
  );
}

function renderWidget(
  mod: ClientAppModule,
  streakState: {
    streak: number;
    checkedInToday: boolean;
    loading: boolean;
    error: boolean;
  },
  nestedWeekly: ClientAppModule | null,
  scale: ModuleDisplayScale,
  sideBySide: boolean,
  globalLayout: ClientAppLayout | undefined
) {
  const sizeProps = {
    compact: scale === "compact",
    large: scale === "large",
    sideBySide,
  };
  const buttonCompact = sideBySide || scale === "compact";
  const stackedButton = stackedHalfWidthWidgetButton(mod, sideBySide);
  switch (mod.key) {
    case "daily_checkin":
      if ((mod.widgetDisplay ?? "full") === "button") {
        return (
          <CheckInButtonStack
            key={mod.key}
            dailyLabel={mod.label.trim() || "Daily Check in"}
            weeklyLabel={
              nestedWeekly
                ? nestedWeekly.label.trim() || "Weekly Check in"
                : undefined
            }
            weeklyVariant={weeklyButtonVariant(nestedWeekly)}
            compact={buttonCompact}
            stacked={stackedButton}
          />
        );
      }
      return (
        <DailyCheckInWidget
          key={mod.key}
          title={mod.label}
          streak={streakState.streak}
          checkedInToday={streakState.checkedInToday}
          loading={streakState.loading}
          error={streakState.error}
          weeklyButton={
            nestedWeekly
              ? {
                  label: nestedWeekly.label.trim() || "Weekly Check in",
                  variant: weeklyButtonVariant(nestedWeekly),
                }
              : undefined
          }
          {...sizeProps}
        />
      );
    case "weekly_check_in":
      if ((mod.widgetDisplay ?? "full") === "button") {
        return (
          <CheckInButton
            key={mod.key}
            href="/weekly-check-in"
            icon="calendar-outline"
            label={mod.label.trim() || "Weekly Check in"}
            compact={buttonCompact}
            stacked={stackedButton}
          />
        );
      }
      {
        const { compact, minimal } = resolveModuleLayoutStyle(mod, globalLayout);
        return (
          <NavCard
            key={mod.key}
            href="/weekly-check-in"
            title={mod.label.trim() || "Weekly Check-in"}
            description={minimal ? "" : mod.subtitle}
            icon={mod.icon as keyof typeof Ionicons.glyphMap}
            iconColor={isNavIconColor(mod.iconColor) ? mod.iconColor : "violet"}
            compact={compact}
            large={scale === "large"}
            halfWidth={sideBySide}
          />
        );
      }
    case "daily_water_intake":
      return (
        <WaterIntakeWidget
          key={mod.key}
          title={mod.label}
          subtitle={mod.subtitle}
          {...sizeProps}
        />
      );
    default:
      return null;
  }
}

function renderHomeModule(
  mod: ClientAppModule,
  globalLayout: ClientAppLayout | undefined,
  streakState: {
    streak: number;
    checkedInToday: boolean;
    loading: boolean;
    error: boolean;
  },
  nestedWeekly: ClientAppModule | null,
  halfWidth: boolean
) {
  let scale = resolveModuleDisplayScale(mod);
  if (isWidgetModule(mod) && halfWidth && scale === "standard") {
    scale = "compact";
  }
  if (isWidgetModule(mod)) {
    return renderWidget(mod, streakState, nestedWeekly, scale, halfWidth, globalLayout);
  }
  const { compact, minimal } = resolveModuleLayoutStyle(mod, globalLayout);
  const route = MODULE_ROUTES[mod.key as ClientAppModuleKey];
  if (!route) return null;
  return (
    <NavCard
      key={mod.key}
      href={route.href}
      title={mod.label}
      description={minimal ? "" : mod.subtitle}
      icon={mod.icon as keyof typeof Ionicons.glyphMap}
      iconColor={isNavIconColor(mod.iconColor) ? mod.iconColor : route.iconColor}
      compact={compact}
      large={scale === "large"}
      halfWidth={halfWidth}
    />
  );
}

function defaultHomeModules(): ClientAppModule[] {
  return DEFAULT_HOME_SECTIONS.flatMap((section) =>
    section.modules.map((mod, index) => ({
      key: mod.key,
      enabled: true,
      label: mod.label,
      subtitle: mod.subtitle,
      icon: mod.icon,
      iconColor: mod.iconColor,
      sectionId: section.id,
      order: index,
      kind: isWidgetModule({ key: mod.key }) ? ("widget" as const) : ("nav" as const),
      tabBarOrder: null,
      rowGroup: null,
      nestedIn: null,
      moduleLayout: "inherit" as const,
      moduleSize: "inherit" as const,
      widgetDisplay: "full" as const,
    }))
  );
}

function buildHomeSections(
  config: { sections?: Array<{ id: string; title: string }>; modules?: ClientAppModule[] } | null
) {
  const sectionDefs = config?.sections?.length
    ? config.sections
    : DEFAULT_HOME_SECTIONS.map((s) => ({ id: s.id, title: s.title }));

  const standaloneModules = config?.modules?.length
    ? normalizeHomeModules(
        config.modules.filter((m) => isHomeModule(m)),
        sectionDefs
      ).filter(isStandaloneHomeModule)
    : defaultHomeModules().filter(isStandaloneHomeModule);

  return sectionDefs
    .map((section) => {
      const sectionMods = standaloneModules.filter((m) => m.sectionId === section.id);
      return {
        id: section.id,
        title: section.title,
        items: layoutSectionModules(sectionMods),
      };
    })
    .filter((section) => section.items.length > 0);
}

export default function HomeScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const { config } = useClientApp();
  const [streak, setStreak] = useState(0);
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [weeklyCheckInDay, setWeeklyCheckInDay] = useState(1);
  const hasLoadedRef = useRef(false);

  const needsStreak = useMemo(() => {
    const modules = config?.modules ?? [];
    if (!modules.length) return true;
    return modules.some(
      (m) =>
        m.key === "daily_checkin" &&
        isHomeModule(m) &&
        (m.widgetDisplay ?? "full") === "full"
    );
  }, [config?.modules]);

  const loadStreak = useCallback(async (options?: { silent?: boolean }) => {
    if (!user || !needsStreak) {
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
  }, [user?.id, needsStreak]);

  useFocusEffect(
    useCallback(() => {
      if (needsStreak) {
        loadStreak({ silent: hasLoadedRef.current });
      }
    }, [loadStreak, needsStreak])
  );

  useEffect(() => {
    if (!needsStreak) return;
    return onStreakShouldRefresh(() => {
      loadStreak({ silent: true });
    });
  }, [loadStreak, needsStreak]);

  useEffect(() => {
    hasLoadedRef.current = false;
    return onAuthSessionChanged(() => {
      hasLoadedRef.current = false;
      if (needsStreak) loadStreak();
    });
  }, [loadStreak, needsStreak]);

  useEffect(() => {
    if (!needsStreak || Platform.OS !== "web" || typeof window === "undefined") {
      return;
    }
    const onPageShow = () => {
      loadStreak({ silent: hasLoadedRef.current });
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [loadStreak, needsStreak]);

  const sections = useMemo(() => buildHomeSections(config), [config]);

  const nestedWeeklyRaw = useMemo(() => {
    if (!config?.modules?.length) return null;
    const sectionDefs = config.sections?.length
      ? config.sections
      : DEFAULT_HOME_SECTIONS.map((s) => ({ id: s.id, title: s.title }));
    const mods = normalizeHomeModules(
      config.modules.filter((m) => isHomeModule(m)),
      sectionDefs
    );
    return weeklyNestedInDaily(mods);
  }, [config]);

  const dailyCheckInModule = useMemo(
    () => config?.modules?.find((m) => m.key === "daily_checkin") ?? null,
    [config?.modules]
  );

  const nestedWeekly = useMemo(() => {
    if (!nestedWeeklyRaw || !dailyCheckInModule) return null;
    if (!shouldShowNestedWeeklyButton(dailyCheckInModule, weeklyCheckInDay)) return null;
    return nestedWeeklyRaw;
  }, [nestedWeeklyRaw, dailyCheckInModule, weeklyCheckInDay]);

  const loadWeeklyCheckInDay = useCallback(async () => {
    if (!nestedWeeklyRaw) return;
    try {
      const { weeklyCheckInDay: day } = await loadWeeklyConfig();
      setWeeklyCheckInDay(day);
    } catch {
      /* keep previous day */
    }
  }, [nestedWeeklyRaw]);

  useFocusEffect(
    useCallback(() => {
      void loadWeeklyCheckInDay();
    }, [loadWeeklyCheckInDay])
  );

  const globalLayout = config?.layout;
  const { compact: sectionCompact } = resolveHomeLayoutStyle(globalLayout);
  const streakState = { streak, checkedInToday, loading, error: loadError };

  return (
    <Screen centered>
      <AppHeader dashboard />

      {sections.length === 0 ? (
        <Card>
          <MutedText style={{ textAlign: "center" }}>
            No modules are enabled on your home screen yet. Ask your coach to turn on features in
            the coach portal, or explore Profile for account settings.
          </MutedText>
        </Card>
      ) : null}

      {sections.map((section) => {
        const hasTitle = section.title.trim().length > 0;
        return (
        <View
          key={section.id}
          style={[styles.section, !hasTitle ? styles.sectionUntitled : null]}
        >
          {hasTitle ? (
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
          ) : null}
          <View style={[styles.nav, sectionCompact ? styles.navCompact : null]}>
            {section.items.map((item) => {
              if (item.type === "half-row") {
                return (
                  <View
                    key={`row-${item.mods.map((m) => m.key).join("-")}`}
                    style={styles.navRow}
                  >
                    {item.mods.map((mod) => (
                      <View key={mod.key} style={styles.halfCell}>
                        <View style={styles.halfCellInner}>
                          {renderHomeModule(
                            mod,
                            globalLayout,
                            streakState,
                            nestedWeekly,
                            true
                          )}
                        </View>
                      </View>
                    ))}
                  </View>
                );
              }

              return renderHomeModule(
                item.mod,
                globalLayout,
                streakState,
                nestedWeekly,
                false
              );
            })}
          </View>
        </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  sectionUntitled: { gap: 8, marginTop: -2 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.02,
    marginBottom: 0,
  },
  nav: { gap: 10 },
  navCompact: { gap: 6 },
  navRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "stretch",
  },
  halfCell: {
    flex: 1,
    minWidth: 0,
    alignSelf: "stretch",
  },
  halfCellInner: {
    flex: 1,
    alignSelf: "stretch",
  },
});

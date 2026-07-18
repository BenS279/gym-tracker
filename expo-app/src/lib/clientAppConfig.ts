import type { Href } from "expo-router";
import type { NavIconColor } from "../theme/colors";

export type ClientAppLayout = "standard" | "compact" | "minimal" | "minimal_compact";

export type ClientAppModuleLayout = "inherit" | "standard" | "compact" | "minimal";

export type ClientAppModuleSize = "inherit" | "half" | "compact" | "large";

export type ClientAppWidgetDisplay = "full" | "button" | "minimal";

/** When weekly check-in is nested inside the daily widget — when to show its button. */
export type ClientAppWeeklyButtonVisibility = "always" | "check_in_day";

export type HeaderElementKey = "logo" | "title" | "notifications" | "settings";

export type HeaderElementAlign = "start" | "center" | "end";

export interface HeaderElement {
  key: HeaderElementKey;
  enabled: boolean;
  order: number;
  align: HeaderElementAlign;
  rowGroup?: string | null;
  moduleSize?: ClientAppModuleSize;
}

export type ClientAppModuleKind = "nav" | "widget";

export type ClientAppModuleKey =
  | "home"
  | "profile"
  | "daily_checkin"
  | "weekly_check_in"
  | "daily_water_intake"
  | "daily_calorie_tracker"
  | "workout_programs"
  | "nutrition_plans"
  | "supplements"
  | "weekly_habits"
  | "coaching_roadmap"
  | "cardio_steps"
  | "progress"
  | "messaging"
  | "resources"
  | "body_measurements"
  | "weigh_ins"
  | "challenges"
  | "ped_tracker";

export interface ClientAppModule {
  key: ClientAppModuleKey;
  enabled: boolean;
  kind?: ClientAppModuleKind;
  label: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  sectionId: string;
  order: number;
  rowGroup?: string | null;
  tabBarOrder?: number | null;
  nestedIn?: ClientAppModuleKey | null;
  moduleLayout?: ClientAppModuleLayout;
  moduleSize?: ClientAppModuleSize;
  widgetDisplay?: ClientAppWidgetDisplay;
  weeklyButtonVisibility?: ClientAppWeeklyButtonVisibility;
}

export interface CoachClientAppConfig {
  version: 1;
  branding: {
    appName: string;
    logoDataUrl: string | null;
    homeScreen: {
      name: string;
      iconDataUrl: string | null;
    };
  };
  theme: {
    mode: "dark" | "light";
    backgroundColor: string;
    buttonColor: string;
    titleColor: string;
    buttonTextColor: string;
  };
  layout: ClientAppLayout;
  sections: Array<{ id: string; title: string }>;
  modules: ClientAppModule[];
  navigation: {
    tabs: Array<{ key: string; enabled: boolean; label: string; order: number }>;
  };
  header: {
    title: string;
    elements: HeaderElement[];
  };
  login: {
    title: string;
    subtitle: string;
  };
}

export const MODULE_ROUTES: Partial<
  Record<ClientAppModuleKey, { href: Href; iconColor: NavIconColor }>
> = {
  home: { href: "/", iconColor: "violet" },
  profile: { href: "/profile", iconColor: "violet" },
  workout_programs: { href: "/workout-programs", iconColor: "orange" },
  daily_calorie_tracker: { href: "/daily-calorie-tracker", iconColor: "orange" },
  nutrition_plans: { href: "/nutrition-plans", iconColor: "blue" },
  supplements: { href: "/supplements", iconColor: "teal" },
  weekly_habits: { href: "/weekly-habits", iconColor: "violet" },
  coaching_roadmap: { href: "/coaching-roadmap", iconColor: "green" },
  cardio_steps: { href: "/cardio-steps", iconColor: "pink" },
  progress: { href: "/(tabs)/progress", iconColor: "blue" },
  messaging: { href: "/messaging", iconColor: "violet" },
  resources: { href: "/resources", iconColor: "orange" },
  body_measurements: { href: "/body-measurements", iconColor: "teal" },
  weigh_ins: { href: "/weigh-ins", iconColor: "pink" },
  challenges: { href: "/challenges", iconColor: "orange" },
  ped_tracker: { href: "/ped-tracker", iconColor: "violet" },
};

export function moduleHref(key: ClientAppModuleKey): string {
  const route = MODULE_ROUTES[key];
  return route ? String(route.href) : "/";
}

export function sortClientAppModules(modules: ClientAppModule[]): ClientAppModule[] {
  return [...modules].sort((a, b) => a.order - b.order);
}

export const WIDGET_MODULE_KEYS = new Set<ClientAppModuleKey>([
  "daily_checkin",
  "weekly_check_in",
  "daily_water_intake",
]);

export function resolveModuleKind(mod: Pick<ClientAppModule, "kind" | "key">): ClientAppModuleKind {
  if (WIDGET_MODULE_KEYS.has(mod.key)) return "widget";
  if (mod.kind === "widget" || mod.kind === "nav") return mod.kind;
  return "nav";
}

export function isWidgetModule(mod: Pick<ClientAppModule, "kind" | "key">): boolean {
  return resolveModuleKind(mod) === "widget";
}

export function isHomeModule(mod: ClientAppModule): boolean {
  return mod.enabled !== false && (mod.tabBarOrder == null || mod.tabBarOrder === undefined);
}

export function tabBarModules(modules: ClientAppModule[]): ClientAppModule[] {
  return sortClientAppModules(modules)
    .filter((m) => m.enabled !== false && resolveModuleKind(m) === "nav" && m.tabBarOrder != null)
    .sort((a, b) => (a.tabBarOrder ?? 0) - (b.tabBarOrder ?? 0));
}

export function resolveHomeLayoutStyle(layout: ClientAppLayout | undefined): {
  compact: boolean;
  minimal: boolean;
} {
  return {
    compact: layout === "compact" || layout === "minimal_compact",
    minimal: layout === "minimal" || layout === "minimal_compact",
  };
}

export function resolveModuleLayoutStyle(
  mod: Pick<ClientAppModule, "moduleLayout" | "moduleSize">,
  globalLayout: ClientAppLayout | undefined
): { compact: boolean; minimal: boolean } {
  const chosen =
    mod.moduleLayout && mod.moduleLayout !== "inherit"
      ? mod.moduleLayout
      : globalLayout ?? "standard";
  const fromLayout = resolveHomeLayoutStyle(chosen as ClientAppLayout);
  if (mod.moduleSize === "compact") {
    return { compact: true, minimal: fromLayout.minimal };
  }
  return fromLayout;
}

export type ModuleDisplayScale = "standard" | "compact" | "large";

export function resolveModuleDisplayScale(
  mod: Pick<ClientAppModule, "moduleSize">
): ModuleDisplayScale {
  if (mod.moduleSize === "compact") return "compact";
  if (mod.moduleSize === "large") return "large";
  return "standard";
}

export const CHECK_IN_MODULE_KEYS = new Set<ClientAppModuleKey>([
  "daily_checkin",
  "weekly_check_in",
]);

export function isCheckInButtonModule(
  mod: Pick<ClientAppModule, "key" | "widgetDisplay">
): boolean {
  const display = mod.widgetDisplay ?? "full";
  return (
    CHECK_IN_MODULE_KEYS.has(mod.key) &&
    (display === "button" || display === "minimal")
  );
}

export function moduleUsesHalfWidth(mod: Pick<ClientAppModule, "moduleSize">): boolean {
  return mod.moduleSize === "half";
}

export function isStandaloneHomeModule(mod: ClientAppModule): boolean {
  return isHomeModule(mod) && !mod.nestedIn;
}

/** True when the daily check-in widget or button appears on the home screen. */
export function hasDailyCheckInOnHome(
  config: Pick<CoachClientAppConfig, "sections" | "modules"> | null | undefined
): boolean {
  if (!config?.modules?.length) {
    return true;
  }
  const sectionDefs = config.sections?.length
    ? config.sections
    : DEFAULT_HOME_SECTIONS.map((s) => ({ id: s.id, title: s.title }));
  const standaloneModules = normalizeHomeModules(
    config.modules.filter((m) => isHomeModule(m)),
    sectionDefs
  ).filter(isStandaloneHomeModule);
  return standaloneModules.some((m) => m.key === "daily_checkin");
}

export function weeklyNestedInDaily(modules: ClientAppModule[]): ClientAppModule | null {
  const weekly = modules.find((m) => m.key === "weekly_check_in");
  if (!weekly || weekly.enabled === false || weekly.nestedIn !== "daily_checkin") return null;
  const daily = modules.find((m) => m.key === "daily_checkin");
  if (!daily || daily.enabled === false) return null;
  return weekly;
}

/** 0 = Sunday … 6 = Saturday — matches coach weekly check-in day. */
export function isWeeklyCheckInDay(weeklyCheckInDay: number, now = new Date()): boolean {
  const day = Math.trunc(weeklyCheckInDay);
  if (!Number.isFinite(day) || day < 0 || day > 6) return false;
  return now.getDay() === day;
}

export function shouldShowNestedWeeklyButton(
  dailyModule: Pick<ClientAppModule, "weeklyButtonVisibility">,
  weeklyCheckInDay: number,
  now = new Date()
): boolean {
  const mode = dailyModule.weeklyButtonVisibility ?? "always";
  if (mode === "always") return true;
  return isWeeklyCheckInDay(weeklyCheckInDay, now);
}

const DEFAULT_DAILY_CHECKIN_MODULE: ClientAppModule = {
  key: "daily_checkin",
  enabled: true,
  kind: "widget",
  label: "Daily Check-in",
  subtitle: "Your streak and daily check-in.",
  icon: "checkbox-outline",
  iconColor: "violet",
  sectionId: "routine",
  order: 0,
  rowGroup: null,
  tabBarOrder: null,
  nestedIn: null,
  moduleLayout: "inherit",
  moduleSize: "inherit",
  widgetDisplay: "full",
  weeklyButtonVisibility: "always",
};

/** Keep widget modules on valid sections and force widget keys to stay widgets. */
export function normalizeHomeModules(
  modules: ClientAppModule[],
  sections: Array<{ id: string; title: string }>
): ClientAppModule[] {
  const sectionIds = new Set(sections.map((section) => section.id));
  const fallbackSectionId = sections[0]?.id ?? "routine";

  return modules.map((mod) => {
    const kind = resolveModuleKind(mod);
    return {
      ...mod,
      kind,
      sectionId: sectionIds.has(mod.sectionId) ? mod.sectionId : fallbackSectionId,
      tabBarOrder: kind === "widget" ? null : mod.tabBarOrder ?? null,
      rowGroup: mod.rowGroup ?? null,
      nestedIn: mod.nestedIn ?? null,
      moduleLayout: mod.moduleLayout ?? "inherit",
      moduleSize: mod.moduleSize ?? "inherit",
      widgetDisplay: mod.widgetDisplay ?? "full",
      weeklyButtonVisibility: mod.weeklyButtonVisibility,
    };
  });
}

/** Ensure the daily check-in widget exists for coached layouts (server adds it too). */
export function ensureDailyCheckInModule(
  modules: ClientAppModule[],
  sections: Array<{ id: string; title: string }>
): ClientAppModule[] {
  const normalized = normalizeHomeModules(modules, sections);
  if (normalized.some((mod) => mod.key === "daily_checkin")) {
    return normalized.map((mod) => {
      if (mod.key !== "daily_checkin" || mod.enabled === false) return mod;
      return {
        ...mod,
        kind: "widget",
        tabBarOrder: null,
      };
    });
  }
  return [
    {
      ...DEFAULT_DAILY_CHECKIN_MODULE,
      sectionId: sections[0]?.id ?? DEFAULT_DAILY_CHECKIN_MODULE.sectionId,
    },
    ...normalized,
  ];
}

export function enabledNavigationTabs(
  config: CoachClientAppConfig | null
): Array<{ key: ClientAppModuleKey; label: string; icon: string; route: string }> {
  const modules = tabBarModules(config?.modules ?? []);
  if (modules.length) {
    return modules.map((mod) => ({
      key: mod.key,
      label: mod.label,
      icon: mod.icon,
      route: moduleHref(mod.key),
    }));
  }

  return [
    { key: "home", label: "Home", icon: "home-outline", route: "/" },
    { key: "progress", label: "Progress", icon: "stats-chart-outline", route: "/(tabs)/progress" },
    { key: "profile", label: "Profile", icon: "person-outline", route: "/profile" },
  ];
}

export function isNavIconColor(value: string): value is NavIconColor {
  return ["orange", "blue", "teal", "violet", "green", "pink"].includes(value);
}

export const DEFAULT_HOME_SECTIONS: Array<{
  id: string;
  title: string;
  modules: Array<{
    key: ClientAppModuleKey;
    label: string;
    subtitle: string;
    icon: string;
    iconColor: NavIconColor;
  }>;
}> = [
  {
    id: "routine",
    title: "Your routine",
    modules: [
      {
        key: "daily_checkin",
        label: "Daily Check-in",
        subtitle: "Your streak and daily check-in.",
        icon: "checkbox-outline",
        iconColor: "violet",
      },
      {
        key: "workout_programs",
        label: "Workout Programs",
        subtitle: "Your default training program.",
        icon: "barbell-outline",
        iconColor: "orange",
      },
      {
        key: "nutrition_plans",
        label: "Nutrition Plans",
        subtitle: "Edit training and rest day meals.",
        icon: "nutrition-outline",
        iconColor: "blue",
      },
      {
        key: "daily_calorie_tracker",
        label: "Daily Calorie Tracker",
        subtitle: "Log food and track calories vs your plan.",
        icon: "restaurant-outline",
        iconColor: "orange",
      },
      {
        key: "supplements",
        label: "Supplements",
        subtitle: "Track what supports your goals.",
        icon: "medkit-outline",
        iconColor: "teal",
      },
    ],
  },
  {
    id: "weekly",
    title: "Weekly tracking",
    modules: [
      {
        key: "weekly_habits",
        label: "Weekly Habits",
        subtitle: "Track habits that build results.",
        icon: "calendar-outline",
        iconColor: "violet",
      },
      {
        key: "coaching_roadmap",
        label: "Coaching Roadmap",
        subtitle: "Follow your plan. Stay on track.",
        icon: "flag-outline",
        iconColor: "green",
      },
      {
        key: "cardio_steps",
        label: "Cardio & Steps",
        subtitle: "Track activity beyond the gym.",
        icon: "heart-outline",
        iconColor: "pink",
      },
    ],
  },
];

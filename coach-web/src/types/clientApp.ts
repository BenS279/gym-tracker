export type ClientAppLayout = "standard" | "compact" | "minimal" | "minimal_compact";

/** Per-module display style; inherit uses the home screen default layout. */
export type ClientAppModuleLayout = "inherit" | "standard" | "compact" | "minimal";

/** Per-module width and scale on the home screen. */
export type ClientAppModuleSize = "inherit" | "half" | "compact" | "large";

/** Full card widget vs compact CTA button (daily / weekly check-in only). */
export type ClientAppWidgetDisplay = "full" | "button" | "minimal";

/** When weekly check-in is nested inside the daily widget — when to show its button. */
export type ClientAppWeeklyButtonVisibility = "always" | "check_in_day";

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
  kind: ClientAppModuleKind;
  label: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  sectionId: string;
  order: number;
  rowGroup: string | null;
  tabBarOrder: number | null;
  /** When set, this module renders inside another (e.g. weekly check-in inside daily check-in). */
  nestedIn: ClientAppModuleKey | null;
  /** Overrides the home screen default layout for this module. */
  moduleLayout: ClientAppModuleLayout;
  /** Width and scale: half width, compact, or large. */
  moduleSize: ClientAppModuleSize;
  /** Full streak/card widget or a simple CTA button (check-in modules only). */
  widgetDisplay: ClientAppWidgetDisplay;
  /** When weekly check-in is nested in daily — always show its button or only on check-in days. */
  weeklyButtonVisibility?: ClientAppWeeklyButtonVisibility;
}

export interface ClientAppSection {
  id: string;
  title: string;
}

export type HeaderElementKey = "logo" | "title" | "notifications" | "settings";

export type HeaderElementAlign = "start" | "center" | "end";

export interface HeaderElement {
  key: HeaderElementKey;
  enabled: boolean;
  order: number;
  align: HeaderElementAlign;
  rowGroup: string | null;
  moduleSize: ClientAppModuleSize;
}

export interface ClientAppHeader {
  /** Title text used by the title element (empty uses app name). */
  title: string;
  elements: HeaderElement[];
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
    buttonColor: string;
    backgroundColor: string;
    titleColor: string;
    buttonTextColor: string;
  };
  layout: ClientAppLayout;
  sections: ClientAppSection[];
  modules: ClientAppModule[];
  navigation: {
    tabs: Array<{ key: string; enabled: boolean; label: string; order: number }>;
  };
  header: ClientAppHeader;
  login: {
    title: string;
    subtitle: string;
  };
}

export const MODULE_ICON_OPTIONS = [
  "home-outline",
  "person-outline",
  "barbell-outline",
  "nutrition-outline",
  "medkit-outline",
  "calendar-outline",
  "flag-outline",
  "heart-outline",
  "stats-chart-outline",
  "chatbubble-outline",
  "folder-outline",
  "body-outline",
  "scale-outline",
  "trophy-outline",
  "checkbox-outline",
  "water-outline",
  "restaurant-outline",
  "flask-outline",
] as const;

export const MODULE_COLOR_OPTIONS = [
  "violet",
  "orange",
  "blue",
  "teal",
  "green",
  "pink",
] as const;

export const WIDGET_MODULE_KEYS = new Set<ClientAppModuleKey>([
  "daily_checkin",
  "weekly_check_in",
  "daily_water_intake",
]);

export const TAB_BAR_MODULE_KEYS = new Set<ClientAppModuleKey>(["home", "progress", "profile"]);

export const CHECK_IN_MODULE_KEYS = new Set<ClientAppModuleKey>([
  "daily_checkin",
  "weekly_check_in",
]);

export function isWidgetModule(mod: Pick<ClientAppModule, "kind" | "key">): boolean {
  return mod.kind === "widget" || WIDGET_MODULE_KEYS.has(mod.key);
}

export function isCheckInButtonModule(
  mod: Pick<ClientAppModule, "key" | "widgetDisplay">
): boolean {
  const display = mod.widgetDisplay ?? "full";
  return (
    CHECK_IN_MODULE_KEYS.has(mod.key) &&
    (display === "button" || display === "minimal")
  );
}

export function isTabBarModule(mod: Pick<ClientAppModule, "tabBarOrder" | "enabled">): boolean {
  return mod.enabled && mod.tabBarOrder != null;
}

export function sectionDisplayTitle(section: ClientAppSection): string {
  return section.title.trim() || "Untitled category";
}

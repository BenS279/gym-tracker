export type ClientAppLayout = "standard" | "compact" | "minimal";

export type ClientAppModuleKind = "nav" | "widget";

export type ClientAppModuleKey =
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
  | "challenges";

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
}

export interface ClientAppSection {
  id: string;
  title: string;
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
  };
  layout: ClientAppLayout;
  sections: ClientAppSection[];
  modules: ClientAppModule[];
  navigation: {
    tabs: Array<{ key: string; enabled: boolean; label: string; order: number }>;
  };
  login: {
    title: string;
    subtitle: string;
  };
}

export const MODULE_ICON_OPTIONS = [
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

export function isWidgetModule(mod: Pick<ClientAppModule, "kind" | "key">): boolean {
  return mod.kind === "widget" || WIDGET_MODULE_KEYS.has(mod.key);
}

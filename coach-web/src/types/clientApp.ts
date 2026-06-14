export type ClientAppLayout = "standard" | "compact" | "minimal";

export type ClientAppModuleKey =
  | "daily_checkin"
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
  label: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  sectionId: string;
  order: number;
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
    backgroundColor: string;
    buttonColor: string;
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
] as const;

export const MODULE_COLOR_OPTIONS = [
  "violet",
  "orange",
  "blue",
  "teal",
  "green",
  "pink",
] as const;

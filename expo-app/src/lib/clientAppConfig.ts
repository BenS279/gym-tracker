import type { Href } from "expo-router";
import type { NavIconColor } from "../theme/colors";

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
  kind?: ClientAppModuleKind;
  label: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  sectionId: string;
  order: number;
  rowGroup?: string | null;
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
  layout: "standard" | "compact" | "minimal";
  sections: Array<{ id: string; title: string }>;
  modules: ClientAppModule[];
  navigation: {
    tabs: Array<{ key: string; enabled: boolean; label: string; order: number }>;
  };
  login: {
    title: string;
    subtitle: string;
  };
}

export const MODULE_ROUTES: Partial<
  Record<ClientAppModuleKey, { href: Href; iconColor: NavIconColor }>
> = {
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
};

export function sortClientAppModules(modules: ClientAppModule[]): ClientAppModule[] {
  return [...modules].sort((a, b) => a.order - b.order);
}

export const WIDGET_MODULE_KEYS = new Set<ClientAppModuleKey>([
  "daily_checkin",
  "weekly_check_in",
  "daily_water_intake",
]);

export function resolveModuleKind(mod: Pick<ClientAppModule, "kind" | "key">): ClientAppModuleKind {
  if (mod.kind === "widget" || mod.kind === "nav") return mod.kind;
  return WIDGET_MODULE_KEYS.has(mod.key) ? "widget" : "nav";
}

export function isWidgetModule(mod: Pick<ClientAppModule, "kind" | "key">): boolean {
  return resolveModuleKind(mod) === "widget";
}

const DEFAULT_TAB_DEFS: Record<
  string,
  { label: string; icon: string; route: "/" | "/progress" | "/profile" }
> = {
  home: { label: "Home", icon: "home", route: "/" },
  progress: { label: "Progress", icon: "stats-chart", route: "/progress" },
  profile: { label: "Profile", icon: "person", route: "/profile" },
};

export function enabledNavigationTabs(
  config: CoachClientAppConfig | null
): Array<{ key: string; label: string; icon: string; route: string }> {
  const tabs = config?.navigation?.tabs?.length
    ? [...config.navigation.tabs].sort((a, b) => a.order - b.order)
    : [
        { key: "home", enabled: true, label: "Home", order: 0 },
        { key: "progress", enabled: true, label: "Progress", order: 1 },
        { key: "profile", enabled: true, label: "Profile", order: 2 },
      ];

  return tabs
    .filter((tab) => tab.enabled !== false)
    .map((tab) => {
      const def = DEFAULT_TAB_DEFS[tab.key];
      if (!def) return null;
      return {
        key: tab.key,
        label: tab.label || def.label,
        icon: def.icon,
        route: def.route,
      };
    })
    .filter((tab): tab is { key: string; label: string; icon: string; route: string } => Boolean(tab));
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

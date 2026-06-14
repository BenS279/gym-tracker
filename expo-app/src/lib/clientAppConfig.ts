import type { Href } from "expo-router";
import type { NavIconColor } from "../theme/colors";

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

export interface CoachClientAppConfig {
  version: 1;
  branding: {
    appName: string;
    logoDataUrl: string | null;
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
};

export function sortClientAppModules(modules: ClientAppModule[]): ClientAppModule[] {
  return [...modules].sort((a, b) => a.order - b.order);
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

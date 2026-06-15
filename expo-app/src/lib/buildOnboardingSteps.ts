import type { Ionicons } from "@expo/vector-icons";
import type { ClientAppModule, ClientAppModuleKey, CoachClientAppConfig } from "./clientAppConfig";
import { isWidgetModule, moduleHref } from "./clientAppConfig";

export type OnboardingHighlight = "modules" | "check-in" | "tab-bar" | "content";

export interface OnboardingTourStep {
  id: string;
  navigateTo: string;
  title: string;
  body: string;
  icon: keyof typeof Ionicons.glyphMap;
  highlight: OnboardingHighlight;
  tabKey?: ClientAppModuleKey;
  optional?: boolean;
}

const FEATURE_MODULE_KEYS: ClientAppModuleKey[] = [
  "workout_programs",
  "nutrition_plans",
  "daily_calorie_tracker",
  "messaging",
  "challenges",
  "resources",
];

function enabledModules(config: CoachClientAppConfig | null): ClientAppModule[] {
  return (config?.modules ?? []).filter((m) => m.enabled);
}

export function buildOnboardingSteps(
  config: CoachClientAppConfig | null,
  isCoached: boolean
): OnboardingTourStep[] {
  const appName = config?.branding.appName ?? "YourPT.app";
  const modules = enabledModules(config);

  const steps: OnboardingTourStep[] = [
    {
      id: "welcome",
      navigateTo: "/(tabs)",
      title: `Welcome to ${appName}`,
      body: "This is your home screen. Your coach chooses which tools appear here — tap any module to open it.",
      icon: "home-outline",
      highlight: "modules",
    },
  ];

  if (modules.some((m) => m.key === "daily_checkin")) {
    steps.push({
      id: "daily-checkin",
      navigateTo: "/(tabs)",
      title: "Daily check-in",
      body: "Log how you feel and track habits each day. Your streak updates on the home screen when you check in.",
      icon: "checkbox-outline",
      highlight: "check-in",
    });
  }

  const featureModule = modules.find(
    (m) => !isWidgetModule(m) && FEATURE_MODULE_KEYS.includes(m.key)
  );
  if (featureModule) {
    steps.push({
      id: `feature-${featureModule.key}`,
      navigateTo: moduleHref(featureModule.key),
      title: featureModule.label,
      body:
        featureModule.subtitle.trim() ||
        `We've opened ${featureModule.label} so you can see where it lives. You can return home anytime from the bottom tabs.`,
      icon: (featureModule.icon || "apps-outline") as keyof typeof Ionicons.glyphMap,
      highlight: "content",
    });
  }

  if (modules.some((m) => m.key === "weekly_check_in")) {
    steps.push({
      id: "weekly-checkin",
      navigateTo: "/weekly-check-in",
      title: "Weekly check-in",
      body: "Once a week, complete your review here — including progress photos on mobile or web.",
      icon: "calendar-outline",
      highlight: "content",
      optional: true,
    });
  }

  steps.push({
    id: "progress",
    navigateTo: "/(tabs)/progress",
    title: "Progress tab",
    body: "Charts, workout history, and trends from your logs live on the Progress tab below.",
    icon: "stats-chart-outline",
    highlight: "tab-bar",
    tabKey: "progress",
  });

  steps.push({
    id: "profile",
    navigateTo: "/(tabs)/profile",
    title: "Profile tab",
    body: isCoached
      ? "View your stats, personal details, and coaching info. Notifications and settings are here too."
      : "Link your coach, set units, and manage your account from the Profile tab.",
    icon: "person-outline",
    highlight: "tab-bar",
    tabKey: "profile",
  });

  if (!isCoached) {
    steps.push({
      id: "coaching",
      navigateTo: "/profile/coaching",
      title: "Link your coach",
      body: "Enter your coach's invite code here when you have one. You can also do this later from Profile → Coaching.",
      icon: "people-outline",
      highlight: "content",
      optional: true,
    });
  }

  return steps;
}

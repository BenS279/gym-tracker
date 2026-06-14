import type { ClientAppModuleKey } from "../types/clientApp";

/** Member app web paths (same origin as coach portal in production). */
export const MODULE_MEMBER_PATHS: Partial<Record<ClientAppModuleKey, string>> = {
  daily_checkin: "/check-in",
  workout_programs: "/workout-programs",
  nutrition_plans: "/nutrition-plans",
  daily_calorie_tracker: "/daily-calorie-tracker",
  supplements: "/supplements",
  weekly_habits: "/weekly-habits",
  coaching_roadmap: "/coaching-roadmap",
  cardio_steps: "/cardio-steps",
  progress: "/progress",
  messaging: "/messaging",
  resources: "/resources",
  body_measurements: "/body-measurements",
  weigh_ins: "/weigh-ins",
  challenges: "/challenges",
};

export const TAB_MEMBER_PATHS: Record<string, string> = {
  home: "/",
  progress: "/progress",
  profile: "/profile",
};

export function memberAppOrigin(): string {
  const configured = import.meta.env.VITE_MEMBER_APP_BASE?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return window.location.origin;
}

export const COACH_PREVIEW_STORAGE_KEY = "yourpt.coachPreviewConfig";
export const COACH_PREVIEW_MODE_KEY = "yourpt.coachPreviewThemeMode";
export const COACH_PREVIEW_ACTIVE_KEY = "yourpt.coachPreviewActive";

export function syncCoachPreviewSession(
  config: unknown,
  previewMode: "light" | "dark"
): void {
  sessionStorage.setItem(COACH_PREVIEW_ACTIVE_KEY, "1");
  sessionStorage.setItem(COACH_PREVIEW_STORAGE_KEY, JSON.stringify(config));
  sessionStorage.setItem(COACH_PREVIEW_MODE_KEY, previewMode);
}

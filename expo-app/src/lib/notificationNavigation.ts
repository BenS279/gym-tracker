import { router } from "expo-router";

/** Member-app routes that notifications may deep-link to. */
const MEMBER_ROUTES: Record<string, string> = {
  "/messaging": "/messaging",
  "/notifications": "/notifications",
  "/challenges": "/challenges",
  "/resources": "/resources",
  "/check-in": "/check-in",
  "/weekly-check-in": "/weekly-check-in",
  "/check-in-photos": "/check-in-photos",
  "/profile/coaching": "/profile/coaching",
  "/nutrition-plans": "/nutrition-plans",
  "/workout-programs": "/workout-programs",
  "/supplements": "/supplements",
  "/body-measurements": "/body-measurements",
  "/weigh-ins": "/weigh-ins",
  "/cardio-steps": "/cardio-steps",
  "/coaching-roadmap": "/coaching-roadmap",
  "/daily-calorie-tracker": "/daily-calorie-tracker",
};

/**
 * Navigate from a notification linkPath. Returns true if navigation occurred.
 */
export function navigateFromNotification(linkPath: string | null | undefined): boolean {
  if (!linkPath?.trim()) return false;

  const normalized = linkPath.trim();
  if (normalized.startsWith("/coach") || normalized.startsWith("/admin")) {
    return false;
  }

  const route = MEMBER_ROUTES[normalized] ?? (normalized.startsWith("/") ? normalized : `/${normalized}`);

  if (route === "/(tabs)" || route === "/") {
    router.push("/(tabs)");
    return true;
  }

  try {
    router.push(route as never);
    return true;
  } catch {
    return false;
  }
}

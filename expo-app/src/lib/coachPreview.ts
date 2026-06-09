import type { CoachClientAppConfig } from "./clientAppConfig";

export const COACH_PREVIEW_ACTIVE_KEY = "yourpt.coachPreviewActive";
export const COACH_PREVIEW_STORAGE_KEY = "yourpt.coachPreviewConfig";
export const COACH_PREVIEW_MODE_KEY = "yourpt.coachPreviewThemeMode";

function hasPreviewQuery(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("coachPreview") === "1";
}

export function isCoachPreviewActive(): boolean {
  if (typeof window === "undefined") return false;
  if (hasPreviewQuery()) return true;
  return sessionStorage.getItem(COACH_PREVIEW_ACTIVE_KEY) === "1";
}

export function readCoachPreviewConfig(): CoachClientAppConfig | null {
  if (typeof window === "undefined" || !isCoachPreviewActive()) return null;
  try {
    const raw = sessionStorage.getItem(COACH_PREVIEW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CoachClientAppConfig;
    return parsed?.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

export function readCoachPreviewThemeMode(): "light" | "dark" | null {
  if (typeof window === "undefined" || !isCoachPreviewActive()) return null;
  const mode = sessionStorage.getItem(COACH_PREVIEW_MODE_KEY);
  return mode === "light" || mode === "dark" ? mode : null;
}

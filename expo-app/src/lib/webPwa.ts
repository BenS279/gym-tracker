import { Platform } from "react-native";

/** True when opened from iOS/Android home screen (standalone display-mode). */
export function isStandalonePwa(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  return window.matchMedia("(display-mode: standalone)").matches;
}

/** Read safe-area insets from CSS env() (reliable in iOS standalone with viewport-fit=cover). */
export function readWebSafeAreaInsets(): {
  top: number;
  right: number;
  bottom: number;
  left: number;
} {
  if (typeof document === "undefined") {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  const el = document.createElement("div");
  el.style.cssText =
    "position:fixed;visibility:hidden;pointer-events:none;padding:" +
    "env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) " +
    "env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)";
  document.documentElement.appendChild(el);
  const s = getComputedStyle(el);
  const top = parseFloat(s.paddingTop) || 0;
  const right = parseFloat(s.paddingRight) || 0;
  const bottom = parseFloat(s.paddingBottom) || 0;
  const left = parseFloat(s.paddingLeft) || 0;
  document.documentElement.removeChild(el);
  return { top, right, bottom, left };
}

/** Space to reserve above the home indicator when the tab bar is position:fixed on web. */
export function webTabBarClearance(bottomInset: number): number {
  return 74 + Math.max(bottomInset, 8);
}

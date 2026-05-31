import { useEffect } from "react";
import { Platform } from "react-native";
import { isStandalonePwa, readWebSafeAreaInsets } from "../lib/webPwa";

/**
 * iOS "Add to Home Screen" uses standalone display mode; env(safe-area-inset-*)
 * must be synced to CSS variables and the document must use dvh, not 100vh alone.
 */
export function WebViewportSync() {
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;

    const root = document.documentElement;
    const apply = () => {
      const { top, right, bottom, left } = readWebSafeAreaInsets();
      root.style.setProperty("--sat", `${top}px`);
      root.style.setProperty("--sar", `${right}px`);
      root.style.setProperty("--sab", `${bottom}px`);
      root.style.setProperty("--sal", `${left}px`);
      if (isStandalonePwa()) {
        root.classList.add("ios-standalone");
      } else {
        root.classList.remove("ios-standalone");
      }
    };

    apply();
    window.addEventListener("resize", apply);
    window.addEventListener("orientationchange", apply);
    return () => {
      window.removeEventListener("resize", apply);
      window.removeEventListener("orientationchange", apply);
    };
  }, []);

  return null;
}

import { useEffect } from "react";
import { Platform } from "react-native";
import { isStandalonePwa } from "../lib/webPwa";

/** Keeps `ios-standalone` class on <html> in sync (backup for the inline script in +html.tsx). */
export function WebViewportSync() {
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;

    const root = document.documentElement;
    const apply = () => {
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

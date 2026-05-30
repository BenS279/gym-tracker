import { useEffect } from "react";
import { Platform } from "react-native";
import { useColors } from "../theme/ThemeContext";

/** Keeps document/root filled on mobile web & iOS home-screen shortcuts. */
export function WebViewportSync() {
  const colors = useColors();

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;

    const html = document.documentElement;
    const body = document.body;
    const bg = colors.bg;

    html.style.setProperty("--app-bg", bg);
    html.style.setProperty("--app-panel", colors.panel);

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", bg);
    html.style.height = "100%";
    body.style.height = "100%";
    body.style.minHeight = "100dvh";
    body.style.margin = "0";
    body.style.padding = "0";
    body.style.overflow = "hidden";
    body.style.backgroundColor = bg;

    const root = body.firstElementChild;
    if (root instanceof HTMLElement) {
      root.style.display = "flex";
      root.style.flexDirection = "column";
      root.style.flex = "1";
      root.style.width = "100%";
      root.style.minHeight = "100dvh";
      root.style.backgroundColor = bg;
    }
  }, [colors.bg, colors.panel]);

  return null;
}

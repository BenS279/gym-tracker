import { Platform, type ViewStyle } from "react-native";

/** Tab row height (padding + icons) used for scroll clearance on web. */
export const WEB_TAB_BAR_BODY_HEIGHT = 74;

/** Bottom inset for tab bar — uses CSS env() on web (iOS home screen shortcut). */
export function tabBarPaddingBottom(insetBottom: number): number | string {
  if (Platform.OS === "web") {
    return "max(env(safe-area-inset-bottom, 0px), 8px)";
  }
  return Math.max(insetBottom, 8);
}

/** Scroll padding so content clears the fixed tab bar on web. */
export function webScrollPaddingExtra(): ViewStyle | null {
  if (Platform.OS !== "web") return null;
  return {
    paddingBottom: `calc(${WEB_TAB_BAR_BODY_HEIGHT}px + env(safe-area-inset-bottom, 0px) + 16px)`,
  } as ViewStyle;
}

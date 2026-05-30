import { Platform } from "react-native";

/** Bottom inset for tab bar — uses CSS env() on web (iOS home screen shortcut). */
export function tabBarPaddingBottom(insetBottom: number): number | string {
  if (Platform.OS === "web") {
    return "max(env(safe-area-inset-bottom, 0px), 8px)";
  }
  return Math.max(insetBottom, 8);
}

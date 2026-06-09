import Constants from "expo-constants";
import { Platform } from "react-native";

const extra = Constants.expoConfig?.extra ?? {};

const BUILD_TIME_API_BASE =
  (process.env.EXPO_PUBLIC_API_BASE_URL as string | undefined) ??
  (extra.apiBaseUrl as string | undefined) ??
  "http://localhost:3000";

/** On web, use same-origin /api so coach subdomains hit the correct host. */
export function resolveApiBaseUrl(): string {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `${window.location.origin}/api`;
  }
  return BUILD_TIME_API_BASE.replace(/\/$/, "");
}

export const API_BASE_URL = BUILD_TIME_API_BASE;

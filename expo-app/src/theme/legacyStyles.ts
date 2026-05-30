import { Platform, ViewStyle } from "react-native";
import { hexToRgba, normalizeHex, ThemeMode } from "./colors";

export function radialPageBackground(bg: string, gradientStart: string): ViewStyle {
  if (Platform.OS === "web") {
    return {
      backgroundColor: bg,
      // @ts-expect-error RN Web CSS background
      backgroundImage: `radial-gradient(1200px 700px at 30% 0%, ${gradientStart} 0%, ${bg} 60%)`,
      backgroundAttachment: "fixed",
    };
  }
  return { backgroundColor: bg };
}

export function panelGradient(panel: string, panel2: string): ViewStyle {
  if (Platform.OS === "web") {
    return {
      backgroundColor: panel,
      // @ts-expect-error RN Web CSS background
      backgroundImage: `linear-gradient(180deg, ${panel} 0%, ${panel2} 100%)`,
    };
  }
  return { backgroundColor: panel };
}

interface StreakCardStyleOptions {
  accent: string;
  gradientStart: string;
  mode: ThemeMode;
}

export function streakCardBackground({
  accent,
  gradientStart,
  mode,
}: StreakCardStyleOptions): ViewStyle {
  const accentHex = normalizeHex(accent) || "#8b5cf6";
  const borderColor = hexToRgba(accentHex, 0.18);
  const tintStrong = hexToRgba(accentHex, mode === "light" ? 0.14 : 0.16);
  const tintSoft = hexToRgba(accentHex, mode === "light" ? 0.06 : 0.08);
  const pageTint = hexToRgba(normalizeHex(gradientStart) || accentHex, mode === "light" ? 0.28 : 0.1);

  if (Platform.OS === "web") {
    return {
      borderColor,
      // @ts-expect-error RN Web CSS background
      backgroundImage: `linear-gradient(145deg, ${tintStrong} 0%, ${pageTint} 55%, ${tintSoft} 100%)`,
    };
  }

  return {
    borderColor,
    backgroundColor: hexToRgba(accentHex, mode === "light" ? 0.1 : 0.12),
  };
}

interface CheckInCtaStyleOptions {
  buttonBg: string;
  buttonBgActive: string;
  buttonShadow: string;
  pressed?: boolean;
}

export function checkInCtaBackground({
  buttonBg,
  buttonBgActive,
  buttonShadow,
  pressed = false,
}: CheckInCtaStyleOptions): ViewStyle {
  const bg = pressed ? buttonBgActive : buttonBg;
  const bgActive = normalizeHex(buttonBgActive) || bg;

  if (Platform.OS === "web") {
    return {
      backgroundColor: bg,
      // @ts-expect-error RN Web CSS background
      backgroundImage: `linear-gradient(135deg, ${buttonBg} 0%, ${bgActive} 100%)`,
      // @ts-expect-error RN Web CSS shadow
      boxShadow: `0 8px 20px ${buttonShadow}`,
    };
  }

  return { backgroundColor: bg };
}

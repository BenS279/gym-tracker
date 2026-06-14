/** Matches member app NavCard icon colours (expo-app/src/theme/colors.ts). */
export const NAV_ICON_COLORS = {
  orange: "#f97316",
  blue: "#3b82f6",
  teal: "#14b8a6",
  violet: "#8b5cf6",
  green: "#22c55e",
  pink: "#ec4899",
} as const;

export const NAV_ICON_BACKGROUNDS = {
  orange: "rgba(249, 115, 22, 0.14)",
  blue: "rgba(59, 130, 246, 0.14)",
  teal: "rgba(20, 184, 166, 0.14)",
  violet: "rgba(139, 92, 246, 0.14)",
  green: "rgba(34, 197, 94, 0.14)",
  pink: "rgba(236, 72, 153, 0.14)",
} as const;

export type NavIconColor = keyof typeof NAV_ICON_COLORS;

export function resolveNavIconColor(value: string): NavIconColor {
  if (value in NAV_ICON_COLORS) return value as NavIconColor;
  return "violet";
}

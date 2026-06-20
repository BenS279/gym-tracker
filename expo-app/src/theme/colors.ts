export type ThemeMode = "dark" | "light";

export interface ThemeColorOption {
  id: string;
  label: string;
  color: string;
}

/** Empty `color` means use the theme preset default. */
export const BACKGROUND_COLOR_OPTIONS: Record<ThemeMode, ThemeColorOption[]> = {
  light: [
    { id: "default", label: "Default", color: "" },
    { id: "soft-gray", label: "Soft gray", color: "#f6f7fb" },
    { id: "white", label: "White", color: "#ffffff" },
    { id: "cool-blue", label: "Cool blue", color: "#eff6ff" },
    { id: "lavender", label: "Lavender", color: "#faf5ff" },
    { id: "mint", label: "Mint", color: "#f0fdf4" },
    { id: "warm", label: "Warm sand", color: "#fff7ed" },
    { id: "blush", label: "Blush", color: "#fdf2f8" },
  ],
  dark: [
    { id: "default", label: "Default", color: "" },
    { id: "navy", label: "Navy", color: "#0b0f19" },
    { id: "charcoal", label: "Charcoal", color: "#111827" },
    { id: "slate", label: "Slate", color: "#0f172a" },
    { id: "indigo", label: "Indigo", color: "#1e1b4b" },
    { id: "plum", label: "Plum", color: "#1a1625" },
    { id: "midnight", label: "Midnight", color: "#0c1222" },
    { id: "stone", label: "Stone", color: "#1c1917" },
  ],
};

export const BUTTON_COLOR_OPTIONS: ThemeColorOption[] = [
  { id: "default", label: "Default", color: "" },
  { id: "purple", label: "Purple", color: "#8b5cf6" },
  { id: "blue", label: "Blue", color: "#3b82f6" },
  { id: "teal", label: "Teal", color: "#14b8a6" },
  { id: "green", label: "Green", color: "#22c55e" },
  { id: "orange", label: "Orange", color: "#f97316" },
  { id: "pink", label: "Pink", color: "#ec4899" },
  { id: "indigo", label: "Indigo", color: "#6366f1" },
];

export const TITLE_COLOR_OPTIONS: Record<ThemeMode, ThemeColorOption[]> = {
  light: [
    { id: "default", label: "Default", color: "" },
    { id: "near-black", label: "Near black", color: "#0b1020" },
    { id: "slate", label: "Slate", color: "#1e293b" },
    { id: "navy", label: "Navy", color: "#1e3a8a" },
    { id: "forest", label: "Forest", color: "#14532d" },
    { id: "wine", label: "Wine", color: "#881337" },
  ],
  dark: [
    { id: "default", label: "Default", color: "" },
    { id: "soft-white", label: "Soft white", color: "#f3f5ff" },
    { id: "cool-gray", label: "Cool gray", color: "#cbd5e1" },
    { id: "sky", label: "Sky", color: "#bae6fd" },
    { id: "mint", label: "Mint", color: "#bbf7d0" },
    { id: "gold", label: "Gold", color: "#fde68a" },
  ],
};

export const BUTTON_TEXT_COLOR_OPTIONS: ThemeColorOption[] = [
  { id: "default", label: "Default", color: "" },
  { id: "white", label: "White", color: "#ffffff" },
  { id: "near-black", label: "Near black", color: "#0b1020" },
  { id: "cream", label: "Cream", color: "#fff7ed" },
  { id: "yellow", label: "Yellow", color: "#fef08a" },
  { id: "mint", label: "Mint", color: "#dcfce7" },
];

export function isThemeColorOption(value: string, options: ThemeColorOption[]): boolean {
  const normalized = normalizeHex(value);
  return options.some((option) => normalizeHex(option.color) === normalized);
}

export interface ThemePreset {
  bg: string;
  gradientStart: string;
  panel: string;
  panel2: string;
  text: string;
  muted: string;
  border: string;
  shadow: string;
  buttonBg: string;
  buttonBgActive: string;
  buttonText: string;
  buttonShadow: string;
  cardOverlay: string;
  inputBg: string;
  accent: string;
  streakAccent: string;
  streakRingTrack: string;
  streakCardBorder: string;
  tabActive: string;
  navAccent: string;
  ghostBg: string;
  pillBg: string;
  error: string;
}

export const PRESETS: Record<"dark" | "light", ThemePreset> = {
  dark: {
    bg: "#0b0f19",
    gradientStart: "#162042",
    panel: "#12192a",
    panel2: "#0f1524",
    text: "#f3f5ff",
    muted: "#b8c0dd",
    border: "rgba(255, 255, 255, 0.08)",
    shadow: "rgba(0, 0, 0, 0.25)",
    buttonBg: "#8b5cf6",
    buttonBgActive: "#7c3aed",
    buttonText: "#ffffff",
    buttonShadow: "rgba(124, 58, 237, 0.35)",
    cardOverlay: "rgba(18, 25, 42, 0.35)",
    inputBg: "rgba(0, 0, 0, 0.15)",
    accent: "#8b5cf6",
    streakAccent: "#8b5cf6",
    streakRingTrack: "rgba(139, 92, 246, 0.22)",
    streakCardBorder: "rgba(139, 92, 246, 0.18)",
    tabActive: "#8b5cf6",
    navAccent: "#6ea8ff",
    ghostBg: "rgba(255, 255, 255, 0.03)",
    pillBg: "rgba(255, 255, 255, 0.03)",
    error: "rgba(255, 120, 120, 0.95)",
  },
  light: {
    bg: "#f6f7fb",
    gradientStart: "#e7ecff",
    panel: "#ffffff",
    panel2: "#f7f8ff",
    text: "#0b1020",
    muted: "#4b556a",
    border: "rgba(11, 16, 32, 0.12)",
    shadow: "rgba(8, 13, 25, 0.14)",
    buttonBg: "#8b5cf6",
    buttonBgActive: "#7c3aed",
    buttonText: "#ffffff",
    buttonShadow: "rgba(124, 58, 237, 0.35)",
    cardOverlay: "#ffffff",
    inputBg: "rgba(0, 0, 0, 0.03)",
    accent: "#8b5cf6",
    streakAccent: "#8b5cf6",
    streakRingTrack: "rgba(139, 92, 246, 0.22)",
    streakCardBorder: "rgba(139, 92, 246, 0.18)",
    tabActive: "#8b5cf6",
    navAccent: "#8b5cf6",
    ghostBg: "rgba(0, 0, 0, 0.03)",
    pillBg: "rgba(0, 0, 0, 0.03)",
    error: "#dc2626",
  },
};

export interface ThemeSettings {
  mode: "dark" | "light";
  backgroundColor: string;
  buttonColor: string;
  titleColor: string;
  buttonTextColor: string;
}

export function defaultSettings(): ThemeSettings {
  return {
    mode: "light",
    backgroundColor: "",
    buttonColor: "",
    titleColor: "",
    buttonTextColor: "",
  };
}

export function normalizeHex(value: unknown): string {
  if (value == null) return "";
  const trimmed = String(value).trim();
  if (trimmed === "") return "";
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toLowerCase()}`;
  return "";
}

export function normalizeSettings(raw: unknown): ThemeSettings {
  const base = defaultSettings();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Partial<ThemeSettings>;
  const mode = obj.mode === "light" ? "light" : "dark";
  return {
    mode,
    backgroundColor: normalizeHex(obj.backgroundColor),
    buttonColor: normalizeHex(obj.buttonColor),
    titleColor: normalizeHex(obj.titleColor),
    buttonTextColor: normalizeHex(obj.buttonTextColor),
  };
}

function hexToRgb(hex: string) {
  const value = normalizeHex(hex);
  if (!value) return null;
  return {
    r: parseInt(value.slice(1, 3), 16),
    g: parseInt(value.slice(3, 5), 16),
    b: parseInt(value.slice(5, 7), 16),
  };
}

function darkenHex(hex: string, amount: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const factor = 1 - amount;
  const r = Math.max(0, Math.min(255, Math.round(rgb.r * factor)));
  const g = Math.max(0, Math.min(255, Math.round(rgb.g * factor)));
  const b = Math.max(0, Math.min(255, Math.round(rgb.b * factor)));
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

function lightenHex(hex: string, amount: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const mix = (channel: number) =>
    Math.max(0, Math.min(255, Math.round(channel + (255 - channel) * amount)));
  return `#${[mix(rgb.r), mix(rgb.g), mix(rgb.b)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(0, 0, 0, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function contrastText(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return "#ffffff";
  const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return lum > 0.58 ? "#0b1020" : "#ffffff";
}

export function resolveTheme(settings: ThemeSettings): ThemePreset {
  const preset = PRESETS[settings.mode] || PRESETS.dark;
  const bg = settings.backgroundColor || preset.bg;
  const gradientStart = settings.backgroundColor
    ? settings.mode === "light"
      ? lightenHex(settings.backgroundColor, 0.08)
      : darkenHex(settings.backgroundColor, 0.15)
    : preset.gradientStart;
  const buttonBg = settings.buttonColor || preset.buttonBg;
  const buttonBgActive = settings.buttonColor
    ? darkenHex(settings.buttonColor, 0.12)
    : preset.buttonBgActive;
  const text = settings.titleColor || preset.text;
  const buttonText = settings.buttonTextColor
    ? settings.buttonTextColor
    : settings.buttonColor
      ? contrastText(buttonBg)
      : preset.buttonText;
  const accent = buttonBg;
  const buttonShadow = settings.buttonColor
    ? hexToRgba(buttonBgActive, 0.35)
    : preset.buttonShadow;

  return {
    ...preset,
    bg,
    gradientStart,
    text,
    buttonBg,
    buttonBgActive,
    buttonText,
    buttonShadow,
    accent,
    streakAccent: accent,
    streakRingTrack: hexToRgba(accent, 0.22),
    streakCardBorder: hexToRgba(accent, 0.18),
    tabActive: accent,
    navAccent: settings.buttonColor ? accent : preset.navAccent,
  };
}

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

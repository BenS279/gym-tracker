/** Background colours for calorie / macro summary boxes. */
export const MACRO_COLORS = {
  calories: "#FF8C42",
  carbs: "#4A90E2",
  protein: "#2ECC71",
  fat: "#9B59B6",
} as const;

export type MacroColorKey = keyof typeof MACRO_COLORS;

export const MACRO_ON_COLOR = "#FFFFFF";

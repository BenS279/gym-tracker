export const IOS_ADD_TO_HOME_STORAGE_KEY = "yourpt_ios_add_to_home_dismissed_v3";

export type IosAddToHomeStep = {
  label: string;
  detail: string;
};

export const IOS_ADD_TO_HOME_COPY = {
  fabLabel: "Install app",
  title: "Add to Home Screen",
  subtitle: "In Safari, follow these steps:",
  closeLabel: "Close",
  hideLabel: "Don't show again",
  footer: "If the menu is at the top, use the ⋯ next to the web address.",
} as const;

export const IOS_ADD_TO_HOME_STEPS: IosAddToHomeStep[] = [
  { label: "⋯", detail: "Tap the 3 dots at the bottom of Safari" },
  { label: "Share", detail: "Tap Share" },
  { label: "More", detail: "Scroll and tap More" },
  { label: "+", detail: "Tap Add to Home Screen" },
];

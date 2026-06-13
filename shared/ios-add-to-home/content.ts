export const IOS_ADD_TO_HOME_STORAGE_KEY = "yourpt_ios_add_to_home_dismissed_v2";

export type IosAddToHomeStep = {
  label: string;
  detail: string;
};

export const IOS_ADD_TO_HOME_COPY = {
  title: "Add to Home Screen",
  subtitle: "Quick access like an app — follow these in Safari:",
  footer:
    "Tap ✕ when finished. If ⋯ is at the top, use the one next to the web address.",
  dismissLabel: "Not now",
  beaconHint: "Tap here",
} as const;

/** Short numbered steps — all visible at once, no taps required on the guide. */
export const IOS_ADD_TO_HOME_STEPS: IosAddToHomeStep[] = [
  { label: "⋯", detail: "Tap the 3 dots at the bottom of Safari" },
  { label: "Share", detail: "Tap Share" },
  { label: "More", detail: "Scroll and tap More" },
  { label: "+", detail: "Tap Add to Home Screen" },
];

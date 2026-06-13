export const IOS_ADD_TO_HOME_STORAGE_KEY = "yourpt_ios_add_to_home_dismissed_v1";

export type IosAddToHomeStepIcon = "dots" | "share" | "more" | "add";

export type IosAddToHomeStep = {
  instruction: string;
  buttonLabel: string;
  icon: IosAddToHomeStepIcon;
};

export const IOS_ADD_TO_HOME_INTRO = {
  title: "Add to your Home Screen",
  body: "Get quick access like a native app. We'll walk you through it step by step.",
  startLabel: "Start",
} as const;

export const IOS_ADD_TO_HOME_STEPS: IosAddToHomeStep[] = [
  {
    instruction: "Tap the 3 dots ⋯ at the bottom of Safari",
    buttonLabel: "I tapped the 3 dots",
    icon: "dots",
  },
  {
    instruction: "Tap Share",
    buttonLabel: "I tapped Share",
    icon: "share",
  },
  {
    instruction: "Scroll and tap More",
    buttonLabel: "I tapped More",
    icon: "more",
  },
  {
    instruction: "Tap Add to Home Screen",
    buttonLabel: "All done",
    icon: "add",
  },
];

import { useEffect, useState } from "react";
import {
  IOS_ADD_TO_HOME_INTRO,
  IOS_ADD_TO_HOME_STEPS,
  type IosAddToHomeStepIcon,
} from "./content";
import { markIosAddToHomeHandled, shouldShowIosAddToHome } from "./detect";

const TOOLBAR_ITEMS: { icon: IosAddToHomeStepIcon; label: string; glyph: string }[] = [
  { icon: "dots", label: "⋯", glyph: "⋯" },
  { icon: "share", label: "Share", glyph: "↑" },
  { icon: "more", label: "More", glyph: "•••" },
  { icon: "add", label: "Add", glyph: "+" },
];

function SafariToolbarMock({ activeIcon }: { activeIcon: IosAddToHomeStepIcon }) {
  return (
    <div className="ios-a2hs-toolbar" aria-hidden>
      {TOOLBAR_ITEMS.map((item) => (
        <div
          key={item.icon}
          className={
            item.icon === activeIcon
              ? "ios-a2hs-toolbar-item ios-a2hs-toolbar-item--active"
              : "ios-a2hs-toolbar-item"
          }
        >
          <span className="ios-a2hs-toolbar-icon">{item.glyph}</span>
          <span className="ios-a2hs-toolbar-label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export function IosAddToHomePrompt() {
  const [visible, setVisible] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    setVisible(shouldShowIosAddToHome());
  }, []);

  function finish() {
    markIosAddToHomeHandled();
    setVisible(false);
  }

  if (!visible) return null;

  const step = IOS_ADD_TO_HOME_STEPS[stepIndex];

  return (
    <div
      className="ios-a2hs"
      role="dialog"
      aria-live="polite"
      aria-label={showIntro ? IOS_ADD_TO_HOME_INTRO.title : step.instruction}
    >
      <div className="ios-a2hs-header">
        <h2 className="ios-a2hs-title">
          {showIntro ? IOS_ADD_TO_HOME_INTRO.title : "Add to Home Screen"}
        </h2>
        <button
          type="button"
          className="ios-a2hs-close"
          aria-label="Dismiss"
          onClick={finish}
        >
          ×
        </button>
      </div>

      {showIntro ? (
        <>
          <p className="ios-a2hs-body">{IOS_ADD_TO_HOME_INTRO.body}</p>
          <div className="ios-a2hs-actions">
            <button
              type="button"
              className="ios-a2hs-btn"
              onClick={() => setShowIntro(false)}
            >
              {IOS_ADD_TO_HOME_INTRO.startLabel}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="ios-a2hs-counter">
            Step {stepIndex + 1} of {IOS_ADD_TO_HOME_STEPS.length}
          </p>
          <p className="ios-a2hs-instruction">{step.instruction}</p>
          <SafariToolbarMock activeIcon={step.icon} />
          <div className="ios-a2hs-actions">
            <button
              type="button"
              className="ios-a2hs-btn"
              onClick={() => {
                if (stepIndex >= IOS_ADD_TO_HOME_STEPS.length - 1) {
                  finish();
                } else {
                  setStepIndex((i: number) => i + 1);
                }
              }}
            >
              {step.buttonLabel}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

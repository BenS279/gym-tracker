import { useCallback, useEffect, useState } from "react";
import { IOS_ADD_TO_HOME_COPY, IOS_ADD_TO_HOME_STEPS } from "./content";
import {
  isStandalonePwa,
  markIosAddToHomeHandled,
  shouldShowIosAddToHome,
} from "./detect";

export function IosAddToHomePrompt() {
  const [visible, setVisible] = useState(false);

  const syncVisibility = useCallback(() => {
    if (isStandalonePwa()) {
      markIosAddToHomeHandled();
      setVisible(false);
      return;
    }
    setVisible(shouldShowIosAddToHome());
  }, []);

  useEffect(() => {
    syncVisibility();

    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("pageshow", syncVisibility);
    window.addEventListener("focus", syncVisibility);

    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("pageshow", syncVisibility);
      window.removeEventListener("focus", syncVisibility);
    };
  }, [syncVisibility]);

  function dismiss() {
    markIosAddToHomeHandled();
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="ios-a2hs-root" role="complementary" aria-label={IOS_ADD_TO_HOME_COPY.title}>
      {/* Top card — keeps Safari toolbar fully tappable below */}
      <div className="ios-a2hs-card">
        <div className="ios-a2hs-card-header">
          <div>
            <h2 className="ios-a2hs-title">{IOS_ADD_TO_HOME_COPY.title}</h2>
            <p className="ios-a2hs-subtitle">{IOS_ADD_TO_HOME_COPY.subtitle}</p>
          </div>
          <button
            type="button"
            className="ios-a2hs-close"
            aria-label="Dismiss guide"
            onClick={dismiss}
          >
            ×
          </button>
        </div>

        <ol className="ios-a2hs-steps">
          {IOS_ADD_TO_HOME_STEPS.map((step, index) => (
            <li key={step.detail} className="ios-a2hs-step">
              <span className="ios-a2hs-step-num">{index + 1}</span>
              <span className="ios-a2hs-step-badge" aria-hidden>
                {step.label}
              </span>
              <span className="ios-a2hs-step-text">{step.detail}</span>
            </li>
          ))}
        </ol>

        <p className="ios-a2hs-footer">{IOS_ADD_TO_HOME_COPY.footer}</p>
      </div>

      {/* Bottom beacon — pointer-events none so Safari menu stays usable */}
      <div className="ios-a2hs-beacon" aria-hidden>
        <svg className="ios-a2hs-arrow" viewBox="0 0 64 120" fill="none">
          <path
            className="ios-a2hs-arrow-path"
            d="M32 4 C32 52, 32 72, 32 96"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            className="ios-a2hs-arrow-head"
            d="M20 88 L32 104 L44 88"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div className="ios-a2hs-target">
          <span className="ios-a2hs-target-ring" />
          <span className="ios-a2hs-target-dot">⋯</span>
          <span className="ios-a2hs-target-label">{IOS_ADD_TO_HOME_COPY.beaconHint}</span>
        </div>
      </div>
    </div>
  );
}

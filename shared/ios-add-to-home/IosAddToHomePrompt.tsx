import { useCallback, useEffect, useState } from "react";
import { IOS_ADD_TO_HOME_COPY, IOS_ADD_TO_HOME_STEPS } from "./content";
import {
  isStandalonePwa,
  markIosAddToHomeHandled,
  shouldShowIosAddToHome,
} from "./detect";

function InstallIcon() {
  return (
    <svg
      className="ios-a2hs-fab-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3v10" />
      <path d="M8 9l4 4 4-4" />
      <path d="M5 21h14" />
    </svg>
  );
}

export function IosAddToHomePrompt() {
  const [eligible, setEligible] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const syncEligibility = useCallback(() => {
    if (isStandalonePwa()) {
      markIosAddToHomeHandled();
      setEligible(false);
      setExpanded(false);
      return;
    }
    setEligible(shouldShowIosAddToHome());
  }, []);

  useEffect(() => {
    syncEligibility();

    document.addEventListener("visibilitychange", syncEligibility);
    window.addEventListener("pageshow", syncEligibility);
    window.addEventListener("focus", syncEligibility);

    return () => {
      document.removeEventListener("visibilitychange", syncEligibility);
      window.removeEventListener("pageshow", syncEligibility);
      window.removeEventListener("focus", syncEligibility);
    };
  }, [syncEligibility]);

  function hideForever() {
    markIosAddToHomeHandled();
    setEligible(false);
    setExpanded(false);
  }

  if (!eligible) return null;

  if (!expanded) {
    return (
      <button
        type="button"
        className="ios-a2hs-fab"
        aria-label={IOS_ADD_TO_HOME_COPY.fabLabel}
        onClick={() => setExpanded(true)}
      >
        <InstallIcon />
        <span className="ios-a2hs-fab-text">{IOS_ADD_TO_HOME_COPY.fabLabel}</span>
      </button>
    );
  }

  return (
    <div className="ios-a2hs-root" role="dialog" aria-label={IOS_ADD_TO_HOME_COPY.title}>
      <div className="ios-a2hs-panel">
        <div className="ios-a2hs-panel-header">
          <h2 className="ios-a2hs-title">{IOS_ADD_TO_HOME_COPY.title}</h2>
          <button
            type="button"
            className="ios-a2hs-close"
            aria-label={IOS_ADD_TO_HOME_COPY.closeLabel}
            onClick={() => setExpanded(false)}
          >
            ×
          </button>
        </div>

        <p className="ios-a2hs-subtitle">{IOS_ADD_TO_HOME_COPY.subtitle}</p>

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

        <button type="button" className="ios-a2hs-hide" onClick={hideForever}>
          {IOS_ADD_TO_HOME_COPY.hideLabel}
        </button>
      </div>

      <div className="ios-a2hs-arrow-wrap" aria-hidden>
        <svg className="ios-a2hs-arrow" viewBox="0 0 32 80" fill="none">
          <path
            d="M16 4 L16 62"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M8 54 L16 68 L24 54"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

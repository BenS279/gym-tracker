import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { COOKIE_CONSENT_KEY, COOKIE_NOTICE_TEXT } from "../../../../shared/legal/content";

function hasConsent(): boolean {
  try {
    return localStorage.getItem(COOKIE_CONSENT_KEY) === "1";
  } catch {
    return true;
  }
}

function storeConsent(): void {
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(!hasConsent());
  }, []);

  if (!visible) return null;

  return (
    <div className="cookie-banner" role="dialog" aria-label="Cookie notice">
      <p className="cookie-banner-text">
        {COOKIE_NOTICE_TEXT}{" "}
        <Link to="/legal/privacy">Privacy Policy</Link>
      </p>
      <button
        type="button"
        className="cookie-banner-btn"
        onClick={() => {
          storeConsent();
          setVisible(false);
        }}
      >
        OK
      </button>
    </div>
  );
}

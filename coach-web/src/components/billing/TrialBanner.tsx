import { Link } from "react-router-dom";
import { createCoachCheckout } from "../../api";

interface TrialBannerProps {
  trialCountdownText: string | null;
  trialDaysRemaining: number | null;
}

export function TrialBanner({ trialCountdownText, trialDaysRemaining }: TrialBannerProps) {
  if (!trialCountdownText) return null;

  async function subscribe() {
    try {
      const { url } = await createCoachCheckout();
      window.location.href = url;
    } catch {
      window.location.href = "/settings";
    }
  }

  return (
    <div className="insight-banner" style={{ marginBottom: "1rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
        <p style={{ margin: 0, flex: "1 1 16rem" }}>{trialCountdownText}</p>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-sm" onClick={() => void subscribe()}>
            Subscribe
          </button>
          <Link to="/settings" className="btn btn-secondary btn-sm">
            Billing settings
          </Link>
        </div>
      </div>
      {trialDaysRemaining !== null && trialDaysRemaining <= 3 ? (
        <p className="muted" style={{ margin: "0.5rem 0 0", fontSize: "0.8125rem" }}>
          After your trial, your portal and linked clients are paused until you subscribe.
        </p>
      ) : null}
    </div>
  );
}

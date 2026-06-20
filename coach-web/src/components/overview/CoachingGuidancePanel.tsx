import { Link } from "react-router-dom";
import type { CoachingGuidance } from "../../lib/clientCoachingInsights";

interface CoachingGuidancePanelProps {
  clientId: string;
  guidance: CoachingGuidance | null;
  loading: boolean;
}

const STATUS_CLASS: Record<CoachingGuidance["status"], string> = {
  on_track: "coaching-status-on-track",
  needs_attention: "coaching-status-attention",
  off_track: "coaching-status-off-track",
  insufficient_data: "coaching-status-unknown",
};

export function CoachingGuidancePanel({ clientId, guidance, loading }: CoachingGuidancePanelProps) {
  if (loading) {
    return (
      <div className="overview-section coaching-guidance">
        <h3>Plan guidance</h3>
        <p className="muted" style={{ fontSize: "0.8125rem", margin: 0 }}>
          Analysing weight, nutrition, and activity…
        </p>
      </div>
    );
  }

  if (!guidance) {
    return (
      <div className="overview-section coaching-guidance">
        <h3>Plan guidance</h3>
        <p className="muted" style={{ fontSize: "0.8125rem", margin: 0 }}>
          Could not load coaching insights.
        </p>
      </div>
    );
  }

  return (
    <div className="overview-section coaching-guidance">
      <div className="overview-section-head">
        <h3>Plan guidance</h3>
        <Link to={`/clients/${clientId}?tab=roadmap`} className="text-link">
          Roadmap →
        </Link>
      </div>

      <div className={`coaching-status-banner ${STATUS_CLASS[guidance.status]}`}>
        <div className="coaching-status-main">
          <span className="coaching-status-badge">{guidance.statusLabel}</span>
          {guidance.phase ? (
            <span className="coaching-phase-pill">{guidance.phaseLabel}</span>
          ) : null}
        </div>
        <p className="coaching-status-summary">{guidance.statusSummary}</p>
        <p className="coaching-weight-line">
          <strong>Weight:</strong> {guidance.weeklyWeightLabel}
        </p>
      </div>

      {guidance.nextSteps.length > 0 ? (
        <div className="coaching-next-steps">
          <h4>Recommended next steps</h4>
          <ol>
            {guidance.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      ) : null}

      {guidance.signals.length > 0 ? (
        <div className="coaching-signals">
          <h4>What we looked at</h4>
          <ul>
            {guidance.signals.map((signal) => (
              <li key={`${signal.category}-${signal.title}`} className={`coaching-signal-${signal.severity}`}>
                <strong>{signal.title}</strong>
                <span>{signal.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {guidance.dataNotes.length > 0 ? (
        <p className="coaching-data-notes muted">
          {guidance.dataNotes.join(" ")}
        </p>
      ) : null}
    </div>
  );
}

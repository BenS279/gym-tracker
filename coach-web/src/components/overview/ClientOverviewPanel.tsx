import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchClientCardioTargets, fetchClientDailyLog } from "../../api";
import {
  formatCardioTargetLabel,
  formatStepsTarget,
  type CardioTargets,
} from "../../lib/cardioTargets";
import { parseDailyLogEntry, sortEntriesByDateDesc } from "../../lib/checkIns";
import type { CoachClient } from "../../types/coach";
import { WeightSparkline } from "./WeightSparkline";

interface ClientOverviewPanelProps {
  client: CoachClient;
}

export function ClientOverviewPanel({ client }: ClientOverviewPanelProps) {
  const [targets, setTargets] = useState<CardioTargets | null>(null);
  const [weightPoints, setWeightPoints] = useState<{ date: string; weightKg: number }[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [logRes, targetsRes] = await Promise.all([
        fetchClientDailyLog(client.id),
        fetchClientCardioTargets(client.id),
      ]);
      const entries = sortEntriesByDateDesc(
        (logRes.entries ?? []).map((e) => parseDailyLogEntry(e as Record<string, unknown>))
      );
      const withWeight = entries
        .filter((e) => e.weightKg != null && Number.isFinite(e.weightKg))
        .slice(0, 14)
        .reverse();
      setWeightPoints(
        withWeight.map((e) => ({ date: e.date, weightKg: e.weightKg as number }))
      );
      setTargets(targetsRes.targets);
    } catch {
      setWeightPoints([]);
      setTargets(null);
    } finally {
      setLoading(false);
    }
  }, [client.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const stepsLabel = useMemo(
    () => (targets ? formatStepsTarget(targets.stepsTarget) : "—"),
    [targets]
  );
  const cardioLabel = useMemo(
    () => (targets ? formatCardioTargetLabel(targets) : "—"),
    [targets]
  );

  return (
    <div className="overview-stack">
      <div className="metrics-mini-grid">
        <div className="metric-mini">
          <div className="label">7-day adherence</div>
          <div className="value">{client.adherencePercent}%</div>
        </div>
        <div className="metric-mini">
          <div className="label">Last check-in</div>
          <div className="value" style={{ fontSize: "1rem" }}>
            {client.lastCheckInLabel}
          </div>
        </div>
        <div className="metric-mini">
          <div className="label">Last active in app</div>
          <div className="value" style={{ fontSize: "1rem" }}>
            {client.lastActiveLabel}
          </div>
        </div>
        <div className="metric-mini">
          <div className="label">Active program</div>
          <div className="value" style={{ fontSize: "1rem" }}>
            {client.activeProgramName ?? "None set"}
          </div>
        </div>
        <div className="metric-mini">
          <div className="label">Steps target</div>
          <div className="value" style={{ fontSize: "1rem" }}>
            {loading ? "…" : stepsLabel}
          </div>
        </div>
        <div className="metric-mini">
          <div className="label">Cardio target</div>
          <div className="value" style={{ fontSize: "1rem" }}>
            {loading ? "…" : cardioLabel}
          </div>
        </div>
      </div>

      <div className="overview-section">
        <div className="overview-section-head">
          <h3>Weight trend</h3>
          <Link to={`/clients/${client.id}?tab=checkins`} className="text-link">
            All check-ins →
          </Link>
        </div>
        {loading ? (
          <p className="muted" style={{ fontSize: "0.8125rem" }}>
            Loading…
          </p>
        ) : (
          <WeightSparkline points={weightPoints} />
        )}
      </div>

      <div className="insight-banner">
        <span>
          <strong>{client.displayName}</strong>
          {" — "}
          {client.linkStatus === "active" ? "Active on your roster" : `Status: ${client.linkStatus}`}
          {client.coachManagesPlans ? " · Plans locked" : ""}
        </span>
        <Link to={`/clients/${client.id}?tab=settings`} className="btn btn-secondary btn-sm">
          Edit targets
        </Link>
      </div>
    </div>
  );
}

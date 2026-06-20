import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchClientCardioTargets,
  fetchClientCoachingRoadmap,
  fetchClientDailyLog,
  fetchClientDailyNutritionLog,
  fetchClientIngredients,
  updateClientLinkStatus,
} from "../../api";
import {
  formatCardioTargetLabel,
  formatStepsTarget,
  type CardioTargets,
} from "../../lib/cardioTargets";
import { parseDailyLogEntry, sortEntriesByDateDesc } from "../../lib/checkIns";
import {
  computeClientCoachingGuidance,
  type CoachingGuidance,
  type DailyNutritionLogEntry,
} from "../../lib/clientCoachingInsights";
import { apiIngredientToCatalogItem } from "../../lib/nutrition/foodSearch";
import { defaultRoadmap, todayISO, type Roadmap } from "../../lib/roadmap/coachingRoadmap";
import type { ClientLinkStatus, CoachClient } from "../../types/coach";
import { CoachingGuidancePanel } from "./CoachingGuidancePanel";
import { WeightSparkline } from "./WeightSparkline";

interface ClientOverviewPanelProps {
  client: CoachClient;
  onClientUpdated?: (client: CoachClient) => void;
}

export function ClientOverviewPanel({ client, onClientUpdated }: ClientOverviewPanelProps) {
  const [targets, setTargets] = useState<CardioTargets | null>(null);
  const [weightPoints, setWeightPoints] = useState<{ date: string; weightKg: number }[]>([]);
  const [guidance, setGuidance] = useState<CoachingGuidance | null>(null);
  const [loading, setLoading] = useState(true);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [logRes, targetsRes, roadmapRes, nutritionRes, ingredientsRes] = await Promise.all([
        fetchClientDailyLog(client.id),
        fetchClientCardioTargets(client.id),
        fetchClientCoachingRoadmap(client.id).catch(() => ({ roadmap: defaultRoadmap() })),
        fetchClientDailyNutritionLog(client.id).catch(() => ({ entries: [] })),
        fetchClientIngredients(client.id).catch(() => ({ ingredients: [] })),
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

      const catalog = (ingredientsRes.ingredients ?? [])
        .map((item) => apiIngredientToCatalogItem(item))
        .filter((item): item is NonNullable<typeof item> => item != null);

      const nutritionEntries = (nutritionRes.entries ?? []).map(
        (entry): DailyNutritionLogEntry => ({
          date: String(entry.date ?? "").slice(0, 10),
          meals: entry.meals,
          targetPlan: entry.targetPlan != null ? String(entry.targetPlan) : undefined,
        })
      );

      setGuidance(
        computeClientCoachingGuidance({
          client,
          todayIso: todayISO(),
          dailyEntries: entries,
          cardioTargets: targetsRes.targets,
          roadmap: (roadmapRes.roadmap ?? defaultRoadmap()) as Roadmap,
          nutritionEntries,
          catalog,
        })
      );
    } catch {
      setWeightPoints([]);
      setTargets(null);
      setGuidance(null);
    } finally {
      setLoading(false);
    }
  }, [client]);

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

  async function setLinkStatus(status: ClientLinkStatus) {
    if (status === client.linkStatus) return;
    const label =
      status === "active"
        ? "reactivate this client on your roster"
        : status === "paused"
          ? "pause coaching for this client"
          : "archive this client";
    if (!confirm(`Are you sure you want to ${label}?`)) return;

    setLinkBusy(true);
    setLinkError("");
    try {
      await updateClientLinkStatus(client.id, status);
      onClientUpdated?.({ ...client, linkStatus: status });
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : "Could not update roster status.");
    } finally {
      setLinkBusy(false);
    }
  }

  return (
    <div className="overview-stack">
      <CoachingGuidancePanel clientId={client.id} guidance={guidance} loading={loading} />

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

      <div className="overview-section">
        <h3>Roster status</h3>
        <p className="muted" style={{ fontSize: "0.8125rem", marginBottom: "0.75rem" }}>
          Paused clients stay linked but are hidden from active coaching. Archived clients are
          removed from your active roster.
        </p>
        {linkError ? <p className="error">{linkError}</p> : null}
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {client.linkStatus !== "active" ? (
            <button
              type="button"
              className="btn btn-sm"
              disabled={linkBusy}
              onClick={() => void setLinkStatus("active")}
            >
              Reactivate
            </button>
          ) : null}
          {client.linkStatus !== "paused" ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={linkBusy}
              onClick={() => void setLinkStatus("paused")}
            >
              Pause
            </button>
          ) : null}
          {client.linkStatus !== "archived" ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={linkBusy}
              onClick={() => void setLinkStatus("archived")}
            >
              Archive
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

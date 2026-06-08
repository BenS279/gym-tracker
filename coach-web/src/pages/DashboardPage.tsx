import { useCallback, useEffect, useMemo, useState } from "react";
import { StatCard } from "../components/StatCard";
import {
  CheckInsAwaitingReview,
  ClientsNeedingAttention,
  RecentActivity,
} from "../components/dashboard/DashboardWidgets";
import { fetchDashboard } from "../api";
import type { CoachDashboardPayload } from "../types/dashboard";

export function DashboardPage() {
  const [data, setData] = useState<CoachDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await fetchDashboard());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dashboard.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const s = data?.stats;
    return [
      {
        label: "Active Clients",
        value: loading ? "—" : String(s?.activeClients ?? 0),
        link: { to: "/clients", text: "" },
      },
      {
        label: "Check-ins This Week",
        value: loading ? "—" : String(s?.checkInsRecent ?? 0),
        delta: "Last 7 days",
        link: { to: "/check-ins", text: "View check-ins →" },
      },
      {
        label: "Clients Off Track",
        value: loading ? "—" : String(s?.clientsOffTrack ?? 0),
        delta: s?.clientsOffTrack ? "Needs your attention" : "All on track",
        deltaWarning: Boolean(s?.clientsOffTrack),
        link: { to: "/clients?filter=attention", text: "" },
      },
    ];
  }, [data, loading]);

  return (
    <>
      {error ? <p className="error">{error}</p> : null}

      <div className="stats-row">
        {stats.map((s) => (
          <StatCard
            key={s.label}
            label={s.label}
            value={s.value}
            delta={s.delta}
            deltaWarning={s.deltaWarning}
            link={s.link?.text ? s.link : undefined}
          />
        ))}
      </div>

      <div className="dashboard-grid">
        <ClientsNeedingAttention
          clients={data?.attentionClients ?? []}
          loading={loading}
        />
        <div>
          <RecentActivity items={data?.recentActivity ?? []} loading={loading} />
          <CheckInsAwaitingReview pending={data?.pendingCheckIns ?? []} loading={loading} />
        </div>
      </div>
    </>
  );
}

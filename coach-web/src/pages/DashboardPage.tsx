import { Link } from "react-router-dom";
import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { StatCard } from "../components/StatCard";
import {
  CheckInsAwaitingReview,
  ClientProgressOverview,
  ClientsNeedingAttention,
  RecentActivity,
  TodaysSchedule,
} from "../components/dashboard/DashboardWidgets";
import { DASHBOARD_STATS } from "../mock/data";

export function DashboardPage() {
  return (
    <>
      <PlaceholderBanner />

      <div className="stats-row">
        {DASHBOARD_STATS.map((s) => (
          <StatCard
            key={s.label}
            label={s.label}
            value={s.value}
            delta={s.delta || undefined}
            deltaPositive={s.deltaPositive}
            deltaWarning={s.deltaWarning}
            link={s.link?.text ? s.link : undefined}
          />
        ))}
      </div>

      <div className="dashboard-grid">
        <ClientsNeedingAttention />
        <div>
          <TodaysSchedule />
          <CheckInsAwaitingReview />
        </div>
      </div>

      <div className="dashboard-grid-bottom">
        <ClientProgressOverview />
        <RecentActivity />
      </div>

      <p className="muted" style={{ marginTop: "1rem", fontSize: "0.8125rem" }}>
        Revenue and retention cards use placeholder metrics until billing analytics are integrated.{" "}
        <Link to="/settings">Coach settings</Link>
      </p>
    </>
  );
}

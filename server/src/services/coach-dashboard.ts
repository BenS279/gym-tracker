import { query } from "../db.js";
import {
  coachClientsTableExists,
  weeklyCheckInHasCoachReviewedColumn,
} from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import {
  listCoachClients,
  type CoachClientSummary,
} from "./coach-clients.js";

export interface CoachDashboardAttentionClient {
  id: string;
  displayName: string;
  issue: string;
  issueVariant: "danger" | "warning" | "muted";
  lastCheckInLabel: string;
  adherencePercent: number;
  detail: string;
}

export interface CoachDashboardRecentActivity {
  id: string;
  icon: "checkin" | "workout";
  text: string;
  time: string;
  timeIso: string;
}

export interface CoachDashboardPendingCheckIn {
  clientId: string;
  displayName: string;
  submittedAgo: string;
  submittedAt: string;
}

export interface CoachDashboardPayload {
  stats: {
    activeClients: number;
    checkInsRecent: number;
    weeklyCheckInsRecent: number;
    clientsOffTrack: number;
  };
  attentionClients: CoachDashboardAttentionClient[];
  recentActivity: CoachDashboardRecentActivity[];
  pendingCheckIns: CoachDashboardPendingCheckIn[];
}

function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const diffMin = Math.floor((Date.now() - then) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function mapAttentionClient(c: CoachClientSummary): CoachDashboardAttentionClient {
  let issue = "Needs follow-up";
  let issueVariant: CoachDashboardAttentionClient["issueVariant"] = "warning";
  let detail = "Review client progress";

  const daysSince = c.lastCheckInDate
    ? Math.round(
        (Date.now() - new Date(`${c.lastCheckInDate}T12:00:00Z`).getTime()) / 86400000
      )
    : null;

  if (!c.lastCheckInDate || (daysSince != null && daysSince >= 2)) {
    issue = "Check-in overdue";
    issueVariant = "danger";
    detail =
      c.lastCheckInLabel === "Never"
        ? "No check-ins submitted yet"
        : `Last check-in: ${c.lastCheckInLabel}`;
  } else if (c.adherencePercent < 70) {
    issue = "Low adherence";
    issueVariant = "warning";
    detail = "Fewer than 5 daily check-ins this week";
  }

  return {
    id: c.id,
    displayName: c.displayName,
    issue,
    issueVariant,
    lastCheckInLabel: c.lastCheckInLabel,
    adherencePercent: c.adherencePercent,
    detail,
  };
}

async function recentActivityForCoach(
  coachId: string,
  isAdmin: boolean
): Promise<CoachDashboardRecentActivity[]> {
  if (!(await coachClientsTableExists())) return [];

  const coachClause = isAdmin ? "" : "AND cc.coach_id = $1";
  const params = isAdmin ? [] : [coachId];

  const res = await query<{
    id: string;
    display_name: string;
    submitted_at: Date;
    trained_today: boolean | null;
  }>(
    `SELECT dl.user_id::text AS id, u.display_name, dl.submitted_at, dl.trained_today
     FROM daily_log dl
     JOIN users u ON u.id = dl.user_id
     JOIN coach_clients cc ON cc.client_id = dl.user_id AND cc.status = 'active'
     WHERE dl.submitted_at IS NOT NULL
       ${coachClause}
     ORDER BY dl.submitted_at DESC
     LIMIT 12`,
    params
  );

  return res.rows.map((row, i) => {
    const iso = row.submitted_at.toISOString();
    const trained = row.trained_today === true;
    return {
      id: `${row.id}-${iso}-${i}`,
      icon: trained ? "workout" : "checkin",
      text: trained
        ? `${row.display_name} logged a check-in and trained today`
        : `${row.display_name} submitted a daily check-in`,
      time: formatRelativeTime(iso),
      timeIso: iso,
    };
  });
}

async function pendingCheckInsForCoach(
  coachId: string,
  isAdmin: boolean
): Promise<CoachDashboardPendingCheckIn[]> {
  if (!(await coachClientsTableExists())) return [];

  const coachClause = isAdmin ? "" : "AND cc.coach_id = $1";
  const params = isAdmin ? [] : [coachId];

  const res = await query<{
    client_id: string;
    display_name: string;
    submitted_at: Date;
  }>(
    `SELECT DISTINCT ON (dl.user_id)
            dl.user_id AS client_id, u.display_name, dl.submitted_at
     FROM daily_log dl
     JOIN users u ON u.id = dl.user_id
     JOIN coach_clients cc ON cc.client_id = dl.user_id AND cc.status = 'active'
     WHERE dl.submitted_at IS NOT NULL
       AND dl.submitted_at >= NOW() - INTERVAL '7 days'
       ${coachClause}
     ORDER BY dl.user_id, dl.submitted_at DESC`,
    params
  );

  return res.rows
    .sort((a, b) => b.submitted_at.getTime() - a.submitted_at.getTime())
    .slice(0, 8)
    .map((row) => {
      const iso = row.submitted_at.toISOString();
      return {
        clientId: row.client_id,
        displayName: row.display_name,
        submittedAgo: formatRelativeTime(iso),
        submittedAt: iso,
      };
    });
}

async function countRecentWeeklyCheckIns(coachId: string, isAdmin: boolean): Promise<number> {
  if (!(await coachClientsTableExists())) return 0;

  const coachClause = isAdmin ? "" : "AND cc.coach_id = $1";
  const params = isAdmin ? [] : [coachId];

  const hasReviewed = await weeklyCheckInHasCoachReviewedColumn();
  const unreviewedClause = hasReviewed ? "AND w.coach_reviewed_at IS NULL" : "";

  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c
     FROM weekly_check_in w
     JOIN coach_clients cc ON cc.client_id = w.user_id AND cc.status = 'active'
     WHERE w.submitted_at IS NOT NULL
       AND w.submitted_at >= NOW() - INTERVAL '7 days'
       ${unreviewedClause}
       ${coachClause}`,
    params
  );
  return Number(res.rows[0]?.c) || 0;
}

async function countRecentCheckIns(coachId: string, isAdmin: boolean): Promise<number> {
  if (!(await coachClientsTableExists())) return 0;

  const coachClause = isAdmin ? "" : "AND cc.coach_id = $1";
  const params = isAdmin ? [] : [coachId];

  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c
     FROM daily_log dl
     JOIN coach_clients cc ON cc.client_id = dl.user_id AND cc.status = 'active'
     WHERE dl.submitted_at IS NOT NULL
       AND dl.submitted_at >= NOW() - INTERVAL '7 days'
       ${coachClause}`,
    params
  );
  return Number(res.rows[0]?.c) || 0;
}

export async function getCoachDashboard(
  coachId: string,
  isAdmin: boolean
): Promise<CoachDashboardPayload> {
  if (!(await coachClientsTableExists())) {
    jsonError(503, "Coaching is not set up yet. Run database migrations.");
  }

  const [
    allClients,
    attentionClients,
    recentActivity,
    pendingCheckIns,
    checkInsRecent,
    weeklyCheckInsRecent,
  ] = await Promise.all([
    listCoachClients(coachId, isAdmin, {}),
    listCoachClients(coachId, isAdmin, { attention: true }),
    recentActivityForCoach(coachId, isAdmin),
    pendingCheckInsForCoach(coachId, isAdmin),
    countRecentCheckIns(coachId, isAdmin),
    countRecentWeeklyCheckIns(coachId, isAdmin),
  ]);

  return {
    stats: {
      activeClients: allClients.length,
      checkInsRecent,
      weeklyCheckInsRecent,
      clientsOffTrack: attentionClients.length,
    },
    attentionClients: attentionClients.slice(0, 5).map(mapAttentionClient),
    recentActivity,
    pendingCheckIns,
  };
}

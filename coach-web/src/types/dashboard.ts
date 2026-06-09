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
}

export interface CoachDashboardPendingCheckIn {
  clientId: string;
  displayName: string;
  submittedAgo: string;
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

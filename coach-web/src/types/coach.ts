export type ClientLinkStatus = "active" | "paused" | "archived";

export interface CoachClient {
  id: string;
  username: string;
  displayName: string;
  linkStatus: ClientLinkStatus;
  coachManagesPlans: boolean;
  assignedAt: string;
  lastCheckInDate: string | null;
  lastCheckInLabel: string;
  lastActiveAt: string | null;
  lastActiveLabel: string;
  adherencePercent: number;
  activeProgramName: string | null;
}

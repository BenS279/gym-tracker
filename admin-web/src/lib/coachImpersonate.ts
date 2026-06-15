import { apiFetch } from "../api";

const COACH_ADMIN_HANDOFF_KEY = "yourpt_coach_admin_handoff";
const HANDOFF_TTL_MS = 30_000;

interface CoachHandoffPayload {
  token: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    role: "coach";
    coachCode?: string | null;
    email?: string | null;
  };
  at: number;
}

export function canOpenCoachDashboard(user: {
  role: string;
  status: string;
  deletedAt: string | null;
}): boolean {
  return user.role === "coach" && user.status === "active" && !user.deletedAt;
}

export async function openCoachDashboard(coachUserId: string): Promise<void> {
  const data = await apiFetch<{
    token: string;
    user: CoachHandoffPayload["user"];
  }>(`/users/${coachUserId}/coach-impersonate`, { method: "POST" });

  const payload: CoachHandoffPayload = {
    token: data.token,
    user: data.user,
    at: Date.now(),
  };
  localStorage.setItem(COACH_ADMIN_HANDOFF_KEY, JSON.stringify(payload));
  window.open(`${window.location.origin}/coach/`, "_blank", "noopener,noreferrer");
}

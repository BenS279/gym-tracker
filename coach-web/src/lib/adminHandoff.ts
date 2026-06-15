/** Must match admin-web/src/lib/coachImpersonate.ts */
const COACH_ADMIN_HANDOFF_KEY = "yourpt_coach_admin_handoff";
const HANDOFF_TTL_MS = 30_000;

export const COACH_IMPERSONATION_SESSION_KEY = "yourpt_coach_impersonation_session";

export interface AdminHandoffSession {
  token: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    role: string;
    coachCode?: string | null;
    email?: string | null;
  };
}

export function consumeAdminHandoff(): AdminHandoffSession | null {
  try {
    const raw = localStorage.getItem(COACH_ADMIN_HANDOFF_KEY);
    if (!raw) return null;
    localStorage.removeItem(COACH_ADMIN_HANDOFF_KEY);

    const parsed = JSON.parse(raw) as {
      token?: string;
      user?: AdminHandoffSession["user"];
      at?: number;
    };
    if (
      !parsed.token ||
      !parsed.user?.id ||
      typeof parsed.at !== "number" ||
      Date.now() - parsed.at > HANDOFF_TTL_MS
    ) {
      return null;
    }

    sessionStorage.setItem(COACH_IMPERSONATION_SESSION_KEY, "1");
    return { token: parsed.token, user: parsed.user };
  } catch {
    localStorage.removeItem(COACH_ADMIN_HANDOFF_KEY);
    return null;
  }
}

export function isImpersonationSession(): boolean {
  return sessionStorage.getItem(COACH_IMPERSONATION_SESSION_KEY) === "1";
}

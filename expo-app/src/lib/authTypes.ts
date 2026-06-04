export type UserRole = "user" | "admin" | "coach";

export interface MemberCoachingInfo {
  isCoached: boolean;
  coachManagesPlans: boolean;
  coachDisplayName: string | null;
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role?: UserRole;
  mustResetPassword?: boolean;
  coaching?: MemberCoachingInfo;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
  mustResetPassword?: boolean;
}

export interface MeResponse {
  user: AuthUser;
}

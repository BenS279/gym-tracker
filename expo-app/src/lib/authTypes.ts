export type UserRole = "user" | "admin" | "coach";

export interface MemberCoachingInfo {
  isCoached: boolean;
  coachManagesPlans: boolean;
  coachDisplayName: string | null;
  accessBlocked?: boolean;
  accessBlockedReason?: string | null;
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email?: string | null;
  avatarDataUrl?: string | null;
  role?: UserRole;
  mustResetPassword?: boolean;
  coaching?: MemberCoachingInfo;
}

export interface LoginResponse {
  token: string;
  expiresIn?: number;
  refreshToken?: string;
  user: AuthUser;
  mustResetPassword?: boolean;
}

export interface RefreshResponse {
  token: string;
  expiresIn?: number;
  refreshToken?: string;
}

export interface MeResponse {
  user: AuthUser;
}

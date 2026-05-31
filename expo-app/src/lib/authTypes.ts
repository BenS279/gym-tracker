export type UserRole = "user" | "admin" | "coach";

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role?: UserRole;
  mustResetPassword?: boolean;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
  mustResetPassword?: boolean;
}

export interface MeResponse {
  user: AuthUser;
}

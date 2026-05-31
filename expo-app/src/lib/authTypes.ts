export type UserRole = "user" | "admin";

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role?: UserRole;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface MeResponse {
  user: AuthUser;
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface MeResponse {
  user: AuthUser;
}

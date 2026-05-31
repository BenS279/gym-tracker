export type UserRole = "user" | "admin" | "coach";
export type UserStatus = "active" | "blocked" | "deleted";

const ROLES: UserRole[] = ["user", "admin", "coach"];

export function isUserRole(value: string): value is UserRole {
  return (ROLES as string[]).includes(value);
}

export function slugUserId(username: string): string {
  return username.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 64);
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function canUserLogin(status: UserStatus, deletedAt: Date | string | null): boolean {
  if (deletedAt) return false;
  return status === "active";
}

export function validatePassword(password: string): void {
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }
}

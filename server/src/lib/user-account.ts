export type UserRole = "user" | "admin";
export type UserStatus = "active" | "blocked" | "deleted";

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

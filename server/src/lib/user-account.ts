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

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): void {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    throw new Error("Email is required.");
  }
  if (normalized.length > 254) {
    throw new Error("Email must be at most 254 characters.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error("Enter a valid email address.");
  }
}

export function validateUsername(username: string): void {
  const normalized = normalizeUsername(username);
  if (!normalized || !/^[a-z0-9_-]{2,64}$/.test(normalized)) {
    throw new Error(
      "Username must be 2–64 characters (letters, numbers, underscore, hyphen)."
    );
  }
}

export function canUserLogin(status: UserStatus, deletedAt: Date | string | null): boolean {
  if (deletedAt) return false;
  return status === "active";
}

export function validatePassword(password: string): void {
  if (password.length < 10) {
    throw new Error("Password must be at least 10 characters.");
  }
  if (password.length > 128) {
    throw new Error("Password must be at most 128 characters.");
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("Password must include at least one letter and one number.");
  }
}

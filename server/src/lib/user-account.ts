/** Username allowed to create accounts from the app (Settings → Advanced). */
export const DEV_ADMIN_USERNAME = "dev";

export function slugUserId(username: string): string {
  return username.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 64);
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

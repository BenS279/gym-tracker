import type { AuthUser } from "./authTypes";

export function canEditPlans(user: AuthUser | null | undefined): boolean {
  if (!user?.coaching?.isCoached) return true;
  return !user.coaching.coachManagesPlans;
}

export function coachPlansLockMessage(user: AuthUser | null | undefined): string {
  const name = user?.coaching?.coachDisplayName?.trim();
  if (name) {
    return `${name} manages your workout and nutrition plans. You can view them here, but only your coach can make changes.`;
  }
  return "Your coach manages your workout and nutrition plans. You can view them here, but only your coach can make changes.";
}

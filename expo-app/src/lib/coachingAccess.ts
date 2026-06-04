import type { AuthUser } from "./authTypes";

export function canEditPlans(user: AuthUser | null | undefined): boolean {
  if (!user?.coaching?.isCoached) return true;
  return !user.coaching.coachManagesPlans;
}

/** Create/edit workout programs — coach portal only when client has a coach. */
export function canManageWorkoutPlans(user: AuthUser | null | undefined): boolean {
  return !user?.coaching?.isCoached;
}

export function coachedWorkoutPlanMessage(user: AuthUser | null | undefined): string {
  const name = user?.coaching?.coachDisplayName?.trim();
  if (name) {
    return `${name} builds your workout plans in the coach portal. You can follow workouts here once a plan is assigned.`;
  }
  return "Your coach builds workout plans in the coach portal. You can follow workouts here once a plan is assigned.";
}

export function coachPlansLockMessage(user: AuthUser | null | undefined): string {
  const name = user?.coaching?.coachDisplayName?.trim();
  if (name) {
    return `${name} manages your workout and nutrition plans. You can view them here, but only your coach can make changes.`;
  }
  return "Your coach manages your workout and nutrition plans. You can view them here, but only your coach can make changes.";
}

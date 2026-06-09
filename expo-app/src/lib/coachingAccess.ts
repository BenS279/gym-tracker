import type { AuthUser } from "./authTypes";

/** View/follow plans when coached; structural edits are coach-portal only. */
export function canEditPlans(user: AuthUser | null | undefined): boolean {
  return !user?.coaching?.isCoached;
}

/** Create/edit workout programs — coach portal only when client has a coach. */
export function canManageWorkoutPlans(user: AuthUser | null | undefined): boolean {
  return !user?.coaching?.isCoached;
}

/** Create/edit nutrition plans and roadmap — coach portal when client has a coach. */
export function canManageNutritionPlans(user: AuthUser | null | undefined): boolean {
  return !user?.coaching?.isCoached;
}

/** Edit daily check-in form in settings — coach portal when client has a coach. */
export function canManageCheckInForm(user: AuthUser | null | undefined): boolean {
  return !user?.coaching?.isCoached;
}

/** Cardio & steps targets in settings — coach portal when client has a coach. */
export function canManageCardioTargets(user: AuthUser | null | undefined): boolean {
  return !user?.coaching?.isCoached;
}

/** Supplements list in settings — coach portal when client has a coach. */
export function canManageSupplements(user: AuthUser | null | undefined): boolean {
  return !user?.coaching?.isCoached;
}

export function coachedCheckInFormMessage(user: AuthUser | null | undefined): string {
  const name = user?.coaching?.coachDisplayName?.trim();
  if (name) {
    return `${name} configures your daily check-in form in the coach portal.`;
  }
  return "Your coach configures your daily check-in form in the coach portal.";
}

export function coachedNutritionPlanMessage(user: AuthUser | null | undefined): string {
  const name = user?.coaching?.coachDisplayName?.trim();
  if (name) {
    return `${name} builds your nutrition plans and roadmap in the coach portal. You can follow them here once assigned.`;
  }
  return "Your coach builds nutrition plans and roadmap in the coach portal. You can follow them here once assigned.";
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

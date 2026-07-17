import type { AuthUser } from "./authTypes";

/** Coach portal locks plan editing when both linked and plan management is enabled. */
export function coachManagesMemberPlans(user: AuthUser | null | undefined): boolean {
  return Boolean(user?.coaching?.isCoached && user?.coaching?.coachManagesPlans);
}

/** View/follow plans when coached; structural edits blocked only when coach manages plans. */
export function canEditPlans(user: AuthUser | null | undefined): boolean {
  return !coachManagesMemberPlans(user);
}

/** Create/edit workout programs — blocked only when coach manages plans. */
export function canManageWorkoutPlans(user: AuthUser | null | undefined): boolean {
  return !coachManagesMemberPlans(user);
}

/** Create/edit nutrition plans and roadmap — blocked only when coach manages plans. */
export function canManageNutritionPlans(user: AuthUser | null | undefined): boolean {
  return !coachManagesMemberPlans(user);
}

/** Edit daily check-in form in settings — blocked for coached clients (coach configures shared form). */
export function canManageCheckInForm(user: AuthUser | null | undefined): boolean {
  return !user?.coaching?.isCoached;
}

/** Cardio & steps targets in settings — blocked only when coach manages plans. */
export function canManageCardioTargets(user: AuthUser | null | undefined): boolean {
  return !coachManagesMemberPlans(user);
}

/** Supplements list in settings — blocked only when coach manages plans. */
export function canManageSupplements(user: AuthUser | null | undefined): boolean {
  return !coachManagesMemberPlans(user);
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

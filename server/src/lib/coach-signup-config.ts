/** When false (default), coach self-signup at /coach/signup is blocked — use admin-provisioned pilots. */
export function isCoachSignupEnabled(): boolean {
  return process.env.COACH_SIGNUP_ENABLED === "true";
}

import { getAuthUserId } from "../middleware/auth.js";
import type { Context } from "hono";
import { assertMemberCanEditPlans } from "../services/coaching-access.js";

export async function requireMemberPlanEdit(c: Context): Promise<string> {
  const userId = getAuthUserId(c);
  await assertMemberCanEditPlans(userId);
  return userId;
}

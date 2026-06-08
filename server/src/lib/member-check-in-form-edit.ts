import type { Context } from "hono";
import { getAuthUserId } from "../middleware/auth.js";
import { assertMemberCanEditCheckInForm } from "../services/coaching-access.js";

export async function requireMemberCheckInFormEdit(c: Context): Promise<string> {
  const userId = getAuthUserId(c);
  await assertMemberCanEditCheckInForm(userId);
  return userId;
}

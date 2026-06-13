import { createMiddleware } from "hono/factory";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { verifyAuthToken } from "../lib/jwt.js";
import type { UserRole } from "../lib/user-account.js";
import {
  fetchUserAuthState,
  userAuthStateAllowsLogin,
} from "../lib/user-auth-state.js";
import { touchUserActiveFireAndForget } from "../services/user-activity.js";
import { assertCoachPortalBillingAccess } from "../services/coach-subscription.js";

declare module "hono" {
  interface ContextVariableMap {
    coachUserId: string;
    coachRole: UserRole;
  }
}

export function getCoachUserId(c: Context): string {
  const id = c.get("coachUserId");
  if (!id) throw new Error("Coach context missing.");
  return id;
}

export function getCoachRole(c: Context): UserRole {
  return c.get("coachRole") ?? "user";
}

/** Coach portal: coach or admin role required. */
export const coachPortalAuthMiddleware = createMiddleware(async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    return c.json({ error: "Unauthorized." }, 401);
  }

  try {
    const payload = await verifyAuthToken(match[1]);
    const state = await fetchUserAuthState(payload.sub);
    if (!state || !userAuthStateAllowsLogin(state)) {
      return c.json({ error: "This account is not available." }, 403);
    }
    if (state.role !== "coach" && state.role !== "admin") {
      return c.json({ error: "Coach or admin access required." }, 403);
    }
    c.set("coachUserId", state.id);
    c.set("coachRole", state.role);
    const path = c.req.path;
    const billingExempt = /\/billing(\/|$)/.test(path);
    if (state.role === "coach" && !billingExempt) {
      await assertCoachPortalBillingAccess(state.id);
    }
    touchUserActiveFireAndForget(state.id);
    await next();
  } catch (err) {
    if (err instanceof HTTPException) {
      throw err;
    }
    return c.json({ error: "Unauthorized." }, 401);
  }
});

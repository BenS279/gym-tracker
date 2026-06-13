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
import {
  assertMemberBillingAccess,
} from "../services/coach-subscription.js";

declare module "hono" {
  interface ContextVariableMap {
    userId: string;
    username: string;
    displayName: string;
    role: UserRole;
  }
}

export function getAuthUserId(c: Context): string {
  const userId = c.get("userId");
  if (!userId) {
    throw new HTTPException(401, { message: "Unauthorized." });
  }
  return userId;
}

export function getAuthRole(c: Context): UserRole {
  return c.get("role") ?? "user";
}

export const authMiddleware = createMiddleware(async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    return c.json({ error: "Unauthorized." }, 401);
  }

  try {
    const payload = await verifyAuthToken(match[1]);
    const state = await fetchUserAuthState(payload.sub);
    if (!state || !userAuthStateAllowsLogin(state)) {
      const message =
        state?.status === "blocked"
          ? "This account is temporarily blocked."
          : "This account is not available.";
      return c.json({ error: message }, 403);
    }

    const path = c.req.path;
    const allowedDuringPasswordReset =
      path === "/change-password" ||
      path === "/me" ||
      path === "/connect-coach" ||
      path.endsWith("/auth/change-password") ||
      path.endsWith("/auth/me") ||
      path.endsWith("/auth/connect-coach");
    if (state.mustResetPassword && !allowedDuringPasswordReset) {
      return c.json(
        {
          error: "You must set a new password before continuing.",
          code: "PASSWORD_RESET_REQUIRED",
        },
        403
      );
    }

    c.set("userId", state.id);
    c.set("username", state.username);
    c.set("displayName", state.displayName);
    c.set("role", state.role);

    const billingExempt =
      path === "/me" ||
      path === "/logout" ||
      path.endsWith("/auth/me") ||
      path.endsWith("/auth/logout");
    if (state.role === "user" && !billingExempt) {
      await assertMemberBillingAccess(state.id);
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

/** Member routes: catalog writes require admin role. */
export const requireAdminRoleMiddleware = createMiddleware(async (c, next) => {
  if (getAuthRole(c) !== "admin") {
    return c.json({ error: "Admin access required." }, 403);
  }
  await next();
});

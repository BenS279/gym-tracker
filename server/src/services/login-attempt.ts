import type { Context } from "hono";
import { verifyPassword } from "../lib/password.js";
import {
  publicLoginErrorMessage,
  validateLoginCredentialsInput,
  type LoginFailureReason,
} from "../lib/login-failure.js";
import { checkPortalLoginAllowed } from "../lib/portal-login-guard.js";
import { checkLoginRateLimit } from "../lib/rate-limit.js";
import {
  fetchUserAuthState,
  fetchUserCredentialsByUsername,
  userAuthStateAllowsLogin,
} from "../lib/user-auth-state.js";
import type { UserRole } from "../lib/user-account.js";
import { recordLoginEvent } from "./login-events.js";

export type LoginAttemptSuccess = {
  ok: true;
  user: {
    id: string;
    username: string;
    display_name: string;
    must_reset_password: boolean;
    role: UserRole;
  };
};

export type LoginAttemptFailure = {
  ok: false;
  status: number;
  message: string;
  reason: LoginFailureReason;
  userId: string | null;
  username: string;
};

export type LoginAttemptResult = LoginAttemptSuccess | LoginAttemptFailure;

function clientIp(c: Context): string | null {
  return (
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    c.req.header("x-real-ip") ||
    null
  );
}

async function fail(
  c: Context,
  opts: {
    username: string;
    userId: string | null;
    status: number;
    reason: LoginFailureReason;
    message?: string;
  }
): Promise<LoginAttemptFailure> {
  await recordLoginEvent(c, {
    userId: opts.userId,
    username: opts.username,
    success: false,
    failureReason: opts.reason,
  });
  return {
    ok: false,
    status: opts.status,
    message: opts.message ?? publicLoginErrorMessage(opts.reason),
    reason: opts.reason,
    userId: opts.userId,
    username: opts.username,
  };
}

export async function attemptLogin(
  c: Context,
  rawUsername: unknown,
  rawPassword: unknown,
  opts: { requireAdmin?: boolean; checkPortal?: boolean; portalSlug?: string | null } = {}
): Promise<LoginAttemptResult> {
  const input = validateLoginCredentialsInput(rawUsername, rawPassword);
  if (!input.ok) {
    const result = await fail(c, {
      username: String(rawUsername ?? "").trim().toLowerCase() || "(empty)",
      userId: null,
      status: input.status,
      reason: input.reason,
      message: input.message,
    });
    return result;
  }

  const { username, password } = input;
  const ip = clientIp(c);
  const rate = checkLoginRateLimit(ip, username);
  if (!rate.allowed) {
    return fail(c, {
      username,
      userId: null,
      status: 429,
      reason: "rate_limited",
    });
  }

  const user = await fetchUserCredentialsByUsername(username);
  if (!user) {
    return fail(c, {
      username,
      userId: null,
      status: 401,
      reason: "user_not_found",
    });
  }

  if (!verifyPassword(password, user.password_hash)) {
    return fail(c, {
      username,
      userId: user.id,
      status: 401,
      reason: "wrong_password",
    });
  }

  if (opts.requireAdmin && user.role !== "admin") {
    return fail(c, {
      username,
      userId: user.id,
      status: 403,
      reason: "admin_required",
    });
  }

  const state = await fetchUserAuthState(user.id);
  if (!state || !userAuthStateAllowsLogin(state)) {
    const reason: LoginFailureReason =
      state?.status === "blocked" ? "account_blocked" : "account_unavailable";
    return fail(c, {
      username,
      userId: user.id,
      status: 403,
      reason,
    });
  }

  if (opts.checkPortal !== false && !opts.requireAdmin) {
    const portal = await checkPortalLoginAllowed(
      c,
      {
        id: user.id,
        role: state.role,
      },
      opts.portalSlug
    );
    if (!portal.allowed) {
      return fail(c, {
        username,
        userId: user.id,
        status: 403,
        reason: portal.reason,
        message: portal.message,
      });
    }
  }

  await recordLoginEvent(c, {
    userId: user.id,
    username,
    success: true,
    failureReason: null,
  });

  return {
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      display_name: user.display_name,
      must_reset_password: user.must_reset_password,
      role: state.role,
    },
  };
}

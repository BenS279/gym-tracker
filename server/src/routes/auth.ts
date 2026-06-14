import { Hono } from "hono";
import { dbErrorMessage, routeErrorMessage } from "../config.js";
import { query } from "../db.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { validatePassword, type UserRole } from "../lib/user-account.js";
import {
  fetchUserAuthState,
  fetchUserCredentialsByUsername,
  userAuthStateAllowsLogin,
} from "../lib/user-auth-state.js";
import {
  usersHasCoachCode,
  usersHasEmail,
  usersHasAvatarDataUrl,
  usersHasLastLoginAt,
  usersHasMustResetPassword,
} from "../lib/db-schema.js";
import { authMiddleware, getAuthUserId } from "../middleware/auth.js";
import { recordLoginEvent } from "../services/login-events.js";
import { fetchMemberCoachingStatus } from "../services/coaching-access.js";
import { touchUserActive } from "../services/user-activity.js";
import { checkForgotPasswordRateLimit, checkLoginRateLimit, checkSignupRateLimit } from "../lib/rate-limit.js";
import {
  clearAuthSession,
  issueAuthSession,
  refreshAuthSession,
} from "../lib/auth-session.js";
import { revokeAllRefreshTokensForUser } from "../lib/refresh-tokens.js";
import { assertPortalLoginAllowed } from "../lib/portal-login-guard.js";
import { isCoachSignupEnabled } from "../lib/coach-signup-config.js";
import { registerUser, type RegisterRole } from "../services/register-user.js";
import {
  requestPasswordReset,
  resetPasswordWithToken,
} from "../services/password-reset.js";
import {
  acceptCoachClientLinkRequest,
  previewCoachClientLinkRequest,
} from "../services/coach-client-link-request.js";
import { updateUserProfile } from "../services/user-profile.js";
import { generateUniqueCoachCode } from "../lib/coach-code.js";
import { linkMemberToCoachByCode } from "../services/member-coach-link.js";
import {
  getMemberBillingAccess,
  publicSubscriptionPayload,
  refreshCoachSubscriptionState,
  subscriptionAllowsPortalAccess,
} from "../services/coach-subscription.js";
import { isBillingOperational } from "../lib/stripe-config.js";
import { scheduleAutomatedBillingEmails } from "../services/billing-emails.js";
import { sanitizeAvatarSrc } from "../lib/photo-validation.js";

function clientIp(c: { req: { header: (name: string) => string | undefined } }): string | null {
  return (
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    c.req.header("x-real-ip") ||
    null
  );
}

function publicAuthUser(user: {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  must_reset_password: boolean;
  email?: string | null;
  avatar_data_url?: string | null;
}) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.display_name,
    email: user.email ?? null,
    avatarDataUrl: sanitizeAvatarSrc(user.avatar_data_url),
    role: user.role,
    mustResetPassword: user.must_reset_password,
  };
}

async function publicAuthUserWithCoaching(user: {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  must_reset_password: boolean;
  coach_code?: string | null;
  email?: string | null;
}) {
  const coaching = await fetchMemberCoachingStatus(user.id);
  const base = publicAuthUser(user);
  const billing =
    user.role === "user" ? await getMemberBillingAccess(user.id) : { accessAllowed: true, reason: null, coachId: null };
  const subscription =
    user.role === "coach" ? await refreshCoachSubscriptionState(user.id) : null;

  const coachingPayload = {
    isCoached: coaching.isCoached,
    coachManagesPlans: coaching.coachManagesPlans,
    coachDisplayName: coaching.coachDisplayName,
    ...(billing.accessAllowed
      ? {}
      : { accessBlocked: true, accessBlockedReason: billing.reason }),
  };

  if (user.role === "coach") {
    const billingLive = isBillingOperational();
    const subPayload = subscription ? publicSubscriptionPayload(subscription) : null;
    const accessAllowed = subscription
      ? subscriptionAllowsPortalAccess(subscription.status)
      : true;
    const trialDays = subPayload?.trialDaysRemaining ?? null;

    if (subscription) {
      scheduleAutomatedBillingEmails({
        coachId: user.id,
        email: user.email ?? null,
        displayName: user.display_name,
        subscription,
      });
    }

    return {
      ...base,
      coachCode: user.coach_code,
      coaching: coachingPayload,
      subscription: subPayload
        ? {
            ...subPayload,
            billingLive,
            accessAllowed,
            blockedReason: accessAllowed
              ? null
              : subscription!.suspendedReason?.trim() ||
                "Subscription has expired. Renew now.",
            showTrialBanner:
              billingLive &&
              subscription!.status === "trialing" &&
              accessAllowed &&
              trialDays !== null &&
              trialDays <= 14,
          }
        : null,
    };
  }

  return {
    ...base,
    coaching: coachingPayload,
  };
}

async function loadAuthUserRow(userId: string) {
  const resetCol = (await usersHasMustResetPassword())
    ? "must_reset_password"
    : "FALSE AS must_reset_password";
  const coachCodeCol = (await usersHasCoachCode())
    ? "coach_code"
    : "NULL::varchar AS coach_code";
  const emailCol = (await usersHasEmail())
    ? "email"
    : "NULL::varchar AS email";
  const avatarCol = (await usersHasAvatarDataUrl())
    ? "avatar_data_url"
    : "NULL::text AS avatar_data_url";
  const res = await query<{
    id: string;
    username: string;
    display_name: string;
    role: UserRole;
    must_reset_password: boolean;
    coach_code: string | null;
    email: string | null;
    avatar_data_url: string | null;
  }>(
    `SELECT id, username, display_name, role, ${resetCol}, ${coachCodeCol}, ${emailCol}, ${avatarCol}
     FROM users WHERE id = $1 LIMIT 1`,
    [userId]
  );
  const row = res.rows[0] ?? null;
  if (row?.role === "coach" && !row.coach_code && (await usersHasCoachCode())) {
    const code = await generateUniqueCoachCode(row.display_name);
    await query(`UPDATE users SET coach_code = $2, updated_at = NOW() WHERE id = $1`, [
      row.id,
      code,
    ]);
    row.coach_code = code;
  }
  return row;
}

export const authRoutes = new Hono();

authRoutes.post("/login", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const username = String(body.username ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "").trim();

    if (!username || !password) {
      jsonError(400, "Username and password are required.");
    }

    const rate = checkLoginRateLimit(clientIp(c), username);
    if (!rate.allowed) {
      return c.json(
        { error: "Too many login attempts. Try again later." },
        429
      );
    }

    const user = await fetchUserCredentialsByUsername(username);
    const passwordOk = user && verifyPassword(password, user.password_hash);

    await recordLoginEvent(c, {
      userId: user?.id ?? null,
      username,
      success: Boolean(passwordOk),
    });

    if (!passwordOk || !user) {
      return c.json({ error: "Invalid username or password." }, 401);
    }

    const state = await fetchUserAuthState(user.id);
    if (!state || !userAuthStateAllowsLogin(state)) {
      const message =
        state?.status === "blocked"
          ? "This account is temporarily blocked."
          : "This account is not available.";
      return c.json({ error: message }, 403);
    }

    await assertPortalLoginAllowed(c, {
      id: user.id,
      role: state.role,
    });

    if (await usersHasLastLoginAt()) {
      await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
    }
    await touchUserActive(user.id);

    const includeRefreshInBody = body.client === "native" || body.client === "mobile";
    const session = await issueAuthSession(
      c,
      {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
      },
      { includeRefreshInBody }
    );

    return c.json({
      token: session.token,
      expiresIn: session.expiresIn,
      refreshToken: session.refreshToken,
      user: await publicAuthUserWithCoaching(user),
      mustResetPassword: user.must_reset_password,
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.post("/refresh", async (c) => {
  try {
    const body = await parseJsonBody(c).catch(() => ({}));
    const session = await refreshAuthSession(c, body);
    if (!session) {
      return c.json({ error: "Session expired. Sign in again." }, 401);
    }
    return c.json({
      token: session.token,
      expiresIn: session.expiresIn,
      refreshToken: session.refreshToken,
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.post("/logout", async (c) => {
  try {
    const body = await parseJsonBody(c).catch(() => ({}));
    await clearAuthSession(c, body);
    return c.json({ ok: true });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.post("/change-password", authMiddleware, async (c) => {
  try {
    const userId = getAuthUserId(c);
    const body = await parseJsonBody(c);
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    try {
      validatePassword(newPassword);
    } catch (e) {
      return c.json({ error: e instanceof Error ? e.message : "Invalid password." }, 400);
    }

    const resetCol = (await usersHasMustResetPassword())
      ? "must_reset_password"
      : "FALSE AS must_reset_password";
    const res = await query<{ password_hash: string; must_reset_password: boolean }>(
      `SELECT password_hash, ${resetCol} FROM users WHERE id = $1 LIMIT 1`,
      [userId]
    );
    const row = res.rows[0];
    if (!row) {
      return c.json({ error: "User not found." }, 404);
    }

    if (!row.must_reset_password) {
      if (!currentPassword || !verifyPassword(currentPassword, row.password_hash)) {
        return c.json({ error: "Current password is incorrect." }, 401);
      }
    }

    const passwordHash = hashPassword(newPassword);
    if (await usersHasMustResetPassword()) {
      await query(
        `UPDATE users SET password_hash = $2, must_reset_password = FALSE, updated_at = NOW() WHERE id = $1`,
        [userId, passwordHash]
      );
    } else {
      await query(
        `UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1`,
        [userId, passwordHash]
      );
    }

    await revokeAllRefreshTokensForUser(userId);
    await clearAuthSession(c, body);

    return c.json({ ok: true });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

authRoutes.post("/register", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const role = String(body.role ?? "user") as RegisterRole;
    if (role === "coach" && !isCoachSignupEnabled()) {
      jsonError(
        403,
        "Coach sign-up is closed during the pilot. Contact support@yourpt.app for access."
      );
    }
    const rate = checkSignupRateLimit(clientIp(c));
    if (!rate.allowed) {
      return c.json({ error: "Too many sign-up attempts. Try again later." }, 429);
    }

    const registered = await registerUser({
      role: role === "coach" ? "coach" : "user",
      username: String(body.username ?? ""),
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
      displayName: String(body.displayName ?? "").trim() || undefined,
      coachCode: String(body.coachCode ?? "").trim() || undefined,
      acceptTerms: body.acceptTerms === true,
    });

    const user = await loadAuthUserRow(registered.userId);
    if (!user) {
      return c.json({ error: "Account created but could not sign in. Try logging in." }, 500);
    }

    if (await usersHasLastLoginAt()) {
      await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
    }
    await touchUserActive(user.id);

    const includeRefreshInBody = body.client === "native" || body.client === "mobile";
    const session = await issueAuthSession(
      c,
      {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
      },
      { includeRefreshInBody }
    );

    return c.json(
      {
        token: session.token,
        expiresIn: session.expiresIn,
        refreshToken: session.refreshToken,
        user: await publicAuthUserWithCoaching(user),
        coachCode: registered.coachCode,
      },
      201
    );
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.post("/forgot-password", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const email = String(body.email ?? "").trim();
    if (!email) {
      jsonError(400, "Email is required.");
    }

    const rate = checkForgotPasswordRateLimit(clientIp(c), email);
    if (!rate.allowed) {
      return c.json({ error: "Too many requests. Try again later." }, 429);
    }

    const result = await requestPasswordReset(email);
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.post("/reset-password", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const token = String(body.token ?? "").trim();
    const newPassword = String(body.newPassword ?? "");
    if (!token || !newPassword) {
      jsonError(400, "Token and new password are required.");
    }

    await resetPasswordWithToken(token, newPassword);
    return c.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message.includes("invalid or has expired")) {
      return c.json({ error: err.message }, 400);
    }
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.get("/coach-link-request", async (c) => {
  try {
    const token = String(c.req.query("token") ?? "").trim();
    if (!token) {
      jsonError(400, "Token is required.");
    }
    const preview = await previewCoachClientLinkRequest(token);
    return c.json(preview);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.post("/accept-coach-link", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const token = String(body.token ?? "").trim();
    if (!token) {
      jsonError(400, "Token is required.");
    }
    const result = await acceptCoachClientLinkRequest(token);
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.post("/users", (c) =>
  c.json(
    { error: "This endpoint has been removed. Use the admin panel to create users." },
    410
  )
);

authRoutes.post("/ping", authMiddleware, async (c) => {
  await touchUserActive(getAuthUserId(c));
  return c.json({ ok: true });
});

authRoutes.get("/me", authMiddleware, async (c) => {
  const userId = getAuthUserId(c);
  try {
    const user = await loadAuthUserRow(userId);
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }
    return c.json({
      user: await publicAuthUserWithCoaching(user),
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

authRoutes.patch("/me", authMiddleware, async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const hasDisplayName = body.displayName !== undefined;
    const hasEmail = body.email !== undefined;
    const hasAvatar = body.avatarDataUrl !== undefined;
    if (!hasDisplayName && !hasEmail && !hasAvatar) {
      jsonError(400, "Provide displayName, email, and/or avatarDataUrl to update.");
    }

    await updateUserProfile(userId, {
      displayName: hasDisplayName ? String(body.displayName) : undefined,
      email: hasEmail ? String(body.email) : undefined,
      avatarDataUrl: hasAvatar ? (body.avatarDataUrl as string | null) : undefined,
    });

    const user = await loadAuthUserRow(userId);
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }
    return c.json({
      user: await publicAuthUserWithCoaching(user),
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.post("/connect-coach", authMiddleware, async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const coachCode = String(body.coachCode ?? "").trim();
    const result = await linkMemberToCoachByCode(userId, coachCode);
    const user = await loadAuthUserRow(userId);
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }
    return c.json({
      ok: true,
      coachId: result.coachId,
      coachDisplayName: result.coachDisplayName,
      user: await publicAuthUserWithCoaching(user),
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

authRoutes.all("*", (c) => c.json({ error: "Method not allowed." }, 405));

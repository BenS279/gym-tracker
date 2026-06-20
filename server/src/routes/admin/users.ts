import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { query } from "../../db.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import {
  isUserRole,
  normalizeUsername,
  slugUserId,
  validatePassword,
  type UserRole,
  type UserStatus,
} from "../../lib/user-account.js";
import { hashPassword } from "../../lib/password.js";
import { ACCESS_TOKEN_TTL_SECONDS, createAuthToken } from "../../lib/jwt.js";
import { revokeAllRefreshTokensForUser } from "../../lib/refresh-tokens.js";
import {
  fetchUserAuthState,
  userAuthStateAllowsLogin,
} from "../../lib/user-auth-state.js";
import { getAdminId } from "../../middleware/admin-auth.js";
import { recordAdminAudit } from "../../services/admin-audit.js";
import { hardDeleteUserAccount } from "../../services/delete-user-account.js";
import { listFailedLoginEventsForUser } from "../../services/login-events.js";
import {
  ensureCoachSubscription,
  getCoachSubscription,
  updateCoachSubscription,
  type CoachSubscriptionStatus,
} from "../../services/coach-subscription.js";
import { sendCoachBillingReminderEmail } from "../../services/billing-emails.js";
import {
  clearLoginRateLimit,
  getLoginRateLimitStatus,
} from "../../lib/rate-limit.js";
import { ensureCoachReferralCode } from "../../lib/coach-code.js";
import {
  usersHasCoachCode,
  usersHasEmail,
} from "../../lib/db-schema.js";
import {
  normalizeEmail,
  validateEmail,
} from "../../lib/user-account.js";

interface UserListRow {
  id: string;
  username: string;
  display_name: string;
  role: string;
  status: string;
  created_at: Date;
  last_login_at: Date | null;
  last_active_at: Date | null;
  deleted_at: Date | null;
  blocked_at: Date | null;
  must_reset_password: boolean;
}

function publicUser(row: UserListRow) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    status: row.status,
    mustResetPassword: row.must_reset_password,
    createdAt: row.created_at.toISOString(),
    lastLoginAt: row.last_login_at?.toISOString() ?? null,
    lastActiveAt: row.last_active_at?.toISOString() ?? null,
    deletedAt: row.deleted_at?.toISOString() ?? null,
    blockedAt: row.blocked_at?.toISOString() ?? null,
  };
}

async function getUserRow(id: string) {
  const emailCol = (await usersHasEmail()) ? "email" : "NULL::varchar AS email";
  const coachCodeCol = (await usersHasCoachCode())
    ? "coach_code"
    : "NULL::varchar AS coach_code";
  const res = await query<
    UserListRow & { blocked_reason: string | null; email: string | null; coach_code: string | null }
  >(
    `SELECT id, username, display_name, role, status, created_at, last_login_at, last_active_at,
            deleted_at, blocked_at, blocked_reason, must_reset_password, ${emailCol}, ${coachCodeCol}
     FROM users WHERE id = $1 LIMIT 1`,
    [id]
  );
  const row = res.rows[0] ?? null;
  if (row?.role === "coach" && !row.coach_code && (await usersHasCoachCode())) {
    row.coach_code = (await ensureCoachReferralCode(row.id)) ?? row.coach_code;
  }
  return row;
}

async function countAdmins(excludeId?: string): Promise<number> {
  const res = excludeId
    ? await query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM users WHERE role = 'admin' AND id <> $1 AND deleted_at IS NULL`,
        [excludeId]
      )
    : await query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM users WHERE role = 'admin' AND deleted_at IS NULL`
      );
  return Number(res.rows[0]?.c) || 0;
}

export const adminUsersRoutes = new Hono();

adminUsersRoutes.get("/", async (c) => {
  try {
    const includeDeleted = c.req.query("includeDeleted") === "1";
    const statusFilter = c.req.query("status");
    const q = String(c.req.query("q") ?? "").trim().toLowerCase();

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!includeDeleted) {
      conditions.push("deleted_at IS NULL");
    }
    if (statusFilter === "active" || statusFilter === "blocked" || statusFilter === "deleted") {
      params.push(statusFilter);
      conditions.push(`status = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conditions.push(
        `(LOWER(username) LIKE $${params.length} OR LOWER(display_name) LIKE $${params.length})`
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await query<UserListRow>(
      `SELECT id, username, display_name, role, status, created_at, last_login_at, last_active_at,
              deleted_at, blocked_at, must_reset_password
       FROM users ${where}
       ORDER BY created_at DESC`,
      params
    );
    return c.json({ users: res.rows.map(publicUser) });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.patch("/:id/password", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = c.req.param("id");
    const body = await parseJsonBody(c);
    const password = String(body.password ?? "");
    const forceResetOnLogin = body.forceResetOnLogin === true;

    try {
      validatePassword(password);
    } catch (e) {
      return c.json({ error: e instanceof Error ? e.message : "Invalid password." }, 400);
    }

    const user = await getUserRow(id);
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }

    const passwordHash = hashPassword(password);
    await query(
      `UPDATE users SET password_hash = $2, must_reset_password = $3, updated_at = NOW() WHERE id = $1`,
      [id, passwordHash, forceResetOnLogin]
    );
    await revokeAllRefreshTokensForUser(id);

    await recordAdminAudit(adminId, "user.set_password", {
      targetType: "user",
      targetId: id,
      metadata: { forceResetOnLogin },
    });

    return c.json({ ok: true, mustResetPassword: forceResetOnLogin });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.patch("/:id/role", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = c.req.param("id");
    const body = await parseJsonBody(c);
    const role = String(body.role ?? "");

    if (!isUserRole(role)) {
      return c.json({ error: "Role must be user, coach, or admin." }, 400);
    }

    const user = await getUserRow(id);
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }

    if (user.id === adminId && role !== "admin") {
      const otherAdmins = await countAdmins(adminId);
      if (otherAdmins === 0) {
        return c.json({ error: "You cannot remove the only admin account." }, 400);
      }
    }

    if (user.role === "admin" && role !== "admin") {
      const otherAdmins = await countAdmins(user.id);
      if (otherAdmins === 0) {
        return c.json({ error: "Cannot change role of the only admin account." }, 400);
      }
    }

    await query(`UPDATE users SET role = $2, updated_at = NOW() WHERE id = $1`, [id, role]);

    if (role === "coach") {
      await ensureCoachSubscription(id);
      if (await usersHasCoachCode()) {
        const codeRow = await query<{ coach_code: string | null }>(
          `SELECT coach_code FROM users WHERE id = $1 LIMIT 1`,
          [id]
        );
        if (!codeRow.rows[0]?.coach_code) {
          await ensureCoachReferralCode(id);
        }
      }
    }

    await recordAdminAudit(adminId, "user.set_role", {
      targetType: "user",
      targetId: id,
      metadata: { role, previousRole: user.role },
    });

    return c.json({ ok: true, role });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.patch("/:id/must-reset-password", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = c.req.param("id");
    const body = await parseJsonBody(c);
    const mustResetPassword = body.mustResetPassword === true;

    const user = await getUserRow(id);
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }

    await query(
      `UPDATE users SET must_reset_password = $2, updated_at = NOW() WHERE id = $1`,
      [id, mustResetPassword]
    );

    await recordAdminAudit(adminId, "user.must_reset_password", {
      targetType: "user",
      targetId: id,
      metadata: { mustResetPassword },
    });

    return c.json({ ok: true, mustResetPassword });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

/** Admin-only: issue a short-lived coach access token (no refresh cookie) for support setup. */
adminUsersRoutes.post("/:id/coach-impersonate", async (c) => {
  const adminId = getAdminId(c);
  try {
    const coachId = c.req.param("id");
    const state = await fetchUserAuthState(coachId);
    if (!state) {
      return c.json({ error: "User not found." }, 404);
    }
    if (state.role !== "coach") {
      return c.json({ error: "Only coach accounts can be opened in the coach dashboard." }, 403);
    }
    if (!userAuthStateAllowsLogin(state)) {
      return c.json({ error: "This coach account is not available." }, 403);
    }

    const token = await createAuthToken({
      id: state.id,
      username: state.username,
      displayName: state.displayName,
    });

    const coachCode = await ensureCoachReferralCode(coachId);
    const emailCol = (await usersHasEmail()) ? "email" : "NULL::varchar AS email";
    const profile = await query<{ email: string | null }>(
      `SELECT ${emailCol} FROM users WHERE id = $1 LIMIT 1`,
      [coachId]
    );

    await recordAdminAudit(adminId, "coach.impersonate", {
      targetType: "user",
      targetId: coachId,
      metadata: { coachUsername: state.username },
    });

    return c.json({
      token,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: {
        id: state.id,
        username: state.username,
        displayName: state.displayName,
        role: "coach",
        coachCode: coachCode ?? null,
        email: profile.rows[0]?.email ?? null,
      },
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.get("/:id", async (c) => {
  try {
    const id = c.req.param("id");
    const row = await getUserRow(id);
    if (!row) {
      return c.json({ error: "User not found." }, 404);
    }

    const [dailyRes, sessionRes, roadmapRes] = await Promise.all([
      query<{ c: string }>(
        "SELECT COUNT(*)::text AS c FROM daily_log WHERE user_id = $1",
        [id]
      ),
      query<{ c: string }>(
        "SELECT COUNT(*)::text AS c FROM workout_sessions WHERE user_id = $1",
        [id]
      ),
      query<{ c: string }>(
        "SELECT COUNT(*)::text AS c FROM coaching_roadmap WHERE user_id = $1",
        [id]
      ),
    ]);

    const failedLogins = await listFailedLoginEventsForUser(id, row.username);
    const loginLockout = getLoginRateLimitStatus(row.username);
    const recentRateLimitFailures = failedLogins.filter(
      (e) =>
        e.failureReason === "rate_limited" &&
        Date.now() - new Date(e.createdAt).getTime() < 15 * 60 * 1000
    ).length;

    return c.json({
      user: {
        ...publicUser(row),
        blockedReason: row.blocked_reason,
        email: row.email ?? null,
        coachCode: row.coach_code ?? null,
      },
      failedLogins,
      loginLockout: {
        active: loginLockout.locked,
        retryAfterSec: loginLockout.retryAfterSec ?? null,
        recentRateLimitFailures,
      },
      stats: {
        dailyLogCount: Number(dailyRes.rows[0]?.c) || 0,
        workoutSessionCount: Number(sessionRes.rows[0]?.c) || 0,
        hasRoadmap: Number(roadmapRes.rows[0]?.c) > 0,
      },
      subscription:
        row.role === "coach"
          ? (await getCoachSubscription(id)) ?? (await ensureCoachSubscription(id))
          : null,
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.patch("/:id/subscription", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = c.req.param("id");
    const row = await getUserRow(id);
    if (!row) {
      return c.json({ error: "User not found." }, 404);
    }
    if (row.role !== "coach") {
      return c.json({ error: "Subscription applies to coach accounts only." }, 400);
    }

    const body = await parseJsonBody(c);
    const status = String(body.status ?? "") as CoachSubscriptionStatus;
    const allowed: CoachSubscriptionStatus[] = [
      "trialing",
      "active",
      "complimentary",
      "past_due",
      "suspended",
      "cancelled",
    ];
    if (!allowed.includes(status)) {
      return c.json({ error: "Invalid subscription status." }, 400);
    }

    const subscription = await updateCoachSubscription(id, {
      status,
      suspendedReason:
        body.reason != null ? String(body.reason).trim() : undefined,
      billingEnabled:
        body.billingEnabled === true
          ? true
          : body.billingEnabled === false
            ? false
            : undefined,
      trialEndsAt:
        body.trialEndsAt !== undefined
          ? body.trialEndsAt === null || body.trialEndsAt === ""
            ? null
            : String(body.trialEndsAt)
          : undefined,
      clearStripeIds: body.clearStripeIds === true,
    });

    await recordAdminAudit(adminId, "coach.subscription", {
      targetType: "user",
      targetId: id,
      metadata: {
        status,
        billingEnabled: body.billingEnabled ?? undefined,
        trialEndsAt: body.trialEndsAt ?? undefined,
        clearStripeIds: body.clearStripeIds === true ? true : undefined,
      },
    });

    return c.json({ subscription });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.post("/:id/billing-reminder", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = c.req.param("id");
    const row = await getUserRow(id);
    if (!row) {
      return c.json({ error: "User not found." }, 404);
    }
    if (row.role !== "coach") {
      return c.json({ error: "Billing reminders apply to coach accounts only." }, 400);
    }
    const email = row.email?.trim();
    if (!email) {
      return c.json({ error: "Coach has no email address on file." }, 400);
    }

    const body = await parseJsonBody(c);
    const customIntro =
      body.message != null ? String(body.message).trim() : undefined;

    await sendCoachBillingReminderEmail({
      coachId: id,
      email,
      displayName: row.display_name,
      customIntro,
    });

    await recordAdminAudit(adminId, "coach.billing_reminder", {
      targetType: "user",
      targetId: id,
      metadata: { email },
    });

    return c.json({ ok: true, message: "Billing reminder sent." });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.post("/", async (c) => {
  const adminId = getAdminId(c);
  try {
    const body = await parseJsonBody(c);
    const username = normalizeUsername(String(body.username ?? ""));
    const password = String(body.password ?? "");
    const displayName = String(body.displayName ?? username).trim() || username;
    const emailRaw = String(body.email ?? "").trim();
    let email: string | null = null;
    if (emailRaw) {
      email = normalizeEmail(emailRaw);
      try {
        validateEmail(email);
      } catch (e) {
        jsonError(400, e instanceof Error ? e.message : "Invalid email.");
      }
    }

    if (!username || !/^[a-z0-9_-]{2,64}$/.test(username)) {
      jsonError(
        400,
        "Username must be 2–64 characters (letters, numbers, underscore, hyphen)."
      );
    }
    try {
      validatePassword(password);
    } catch (e) {
      jsonError(400, e instanceof Error ? e.message : "Invalid password.");
    }

    const id = slugUserId(username);
    const passwordHash = hashPassword(password);

    const existing = await query<{ id: string }>(
      `SELECT id FROM users WHERE username = $1 OR id = $2 LIMIT 1`,
      [username, id]
    );
    if (existing.rows[0]) {
      return c.json({ error: "That username is already taken." }, 409);
    }

    if (email && (await usersHasEmail())) {
      const emailTaken = await query<{ id: string }>(
        `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
        [email]
      );
      if (emailTaken.rows[0]) {
        return c.json({ error: "That email is already registered." }, 409);
      }
    }

    if (await usersHasEmail()) {
      await query(
        `INSERT INTO users (id, username, display_name, password_hash, email, role, status)
         VALUES ($1, $2, $3, $4, $5, 'user', 'active')`,
        [id, username, displayName, passwordHash, email]
      );
    } else {
      await query(
        `INSERT INTO users (id, username, display_name, password_hash, role, status)
         VALUES ($1, $2, $3, $4, 'user', 'active')`,
        [id, username, displayName, passwordHash]
      );
    }

    await recordAdminAudit(adminId, "user.create", {
      targetType: "user",
      targetId: id,
      metadata: { username, email: email ?? undefined },
    });

    return c.json(
      { user: { id, username, displayName, email, role: "user", status: "active" } },
      201
    );
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.post("/:id/unlock-login", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = c.req.param("id");
    const user = await getUserRow(id);
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }

    const failedLogins = await listFailedLoginEventsForUser(id, user.username, 50);
    const cutoff = Date.now() - 15 * 60 * 1000;
    const recentIps = [
      ...new Set(
        failedLogins
          .filter((e) => new Date(e.createdAt).getTime() >= cutoff && e.ipAddress)
          .map((e) => e.ipAddress as string)
      ),
    ];

    const cleared = clearLoginRateLimit(user.username, recentIps);

    await recordAdminAudit(adminId, "user.unlock_login", {
      targetType: "user",
      targetId: id,
      metadata: {
        clearedUsername: cleared.clearedUsername,
        clearedIps: cleared.clearedIps,
      },
    });

    const loginLockout = getLoginRateLimitStatus(user.username);
    return c.json({
      ok: true,
      clearedUsername: cleared.clearedUsername,
      clearedIps: cleared.clearedIps,
      loginLockout: {
        active: loginLockout.locked,
        retryAfterSec: loginLockout.retryAfterSec ?? null,
      },
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.patch("/:id/status", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = c.req.param("id");
    const body = await parseJsonBody(c);
    const status = String(body.status ?? "") as UserStatus;
    const reason = body.reason != null ? String(body.reason).trim() : null;

    if (status !== "active" && status !== "blocked") {
      return c.json({ error: "Status must be active or blocked." }, 400);
    }

    const existing = await query<{ id: string; username: string }>(
      `SELECT id, username FROM users WHERE id = $1 LIMIT 1`,
      [id]
    );
    const user = existing.rows[0];
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }
    if (user.id === adminId && status === "blocked") {
      return c.json({ error: "You cannot block your own admin account." }, 400);
    }

    if (status === "blocked") {
      await query(
        `UPDATE users SET status = 'blocked', blocked_at = NOW(), blocked_reason = $2, updated_at = NOW()
         WHERE id = $1`,
        [id, reason || null]
      );
    } else {
      await query(
        `UPDATE users SET status = 'active', blocked_at = NULL, blocked_reason = NULL, updated_at = NOW()
         WHERE id = $1`,
        [id]
      );
    }

    await recordAdminAudit(adminId, status === "blocked" ? "user.block" : "user.unblock", {
      targetType: "user",
      targetId: id,
      metadata: { reason },
    });

    return c.json({ ok: true, status });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.post("/:id/restore", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = c.req.param("id");
    const res = await query(
      `UPDATE users SET status = 'active', deleted_at = NULL, updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NOT NULL
       RETURNING id`,
      [id]
    );
    if (!res.rowCount) {
      return c.json({ error: "User not found or not soft-deleted." }, 404);
    }
    await recordAdminAudit(adminId, "user.restore", {
      targetType: "user",
      targetId: id,
    });
    return c.json({ ok: true });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminUsersRoutes.delete("/:id", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = c.req.param("id");
    const hard = c.req.query("hard") === "1" || c.req.query("hard") === "true";

    const existing = await query<{ id: string; username: string; role: string }>(
      `SELECT id, username, role FROM users WHERE id = $1 LIMIT 1`,
      [id]
    );
    const user = existing.rows[0];
    if (!user) {
      return c.json({ error: "User not found." }, 404);
    }
    if (user.id === adminId) {
      return c.json({ error: "You cannot delete your own admin account." }, 400);
    }

    if (hard) {
      const body = await parseJsonBody(c).catch(() => ({}));
      const confirmUsername = String(
        (body as Record<string, unknown>).confirmUsername ?? ""
      )
        .trim()
        .toLowerCase();
      if (confirmUsername !== user.username) {
        return c.json(
          { error: "confirmUsername must match the account username exactly." },
          400
        );
      }
      await hardDeleteUserAccount(id);
      await recordAdminAudit(adminId, "user.hard_delete", {
        targetType: "user",
        targetId: id,
        metadata: { username: user.username },
      });
      return c.json({ ok: true, hard: true });
    }

    await query(
      `UPDATE users SET status = 'deleted', deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [id]
    );
    await recordAdminAudit(adminId, "user.soft_delete", {
      targetType: "user",
      targetId: id,
      metadata: { username: user.username },
    });
    return c.json({ ok: true, hard: false });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

import { FormEvent, useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../api";
import { canOpenCoachDashboard, openCoachDashboard } from "../lib/coachImpersonate";

type UserRole = "user" | "coach" | "admin";

type CoachSubscriptionStatus =
  | "trialing"
  | "active"
  | "complimentary"
  | "past_due"
  | "suspended"
  | "cancelled";

interface CoachSubscription {
  coachId: string;
  status: CoachSubscriptionStatus;
  trialEndsAt: string | null;
  subscriptionRenewsAt?: string | null;
  cancelAtPeriodEnd?: boolean;
  billingEnabled: boolean;
  suspendedAt: string | null;
  suspendedReason: string | null;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
}

function formatAdminSubscriptionStatus(sub: CoachSubscription): ReactNode {
  const blocked =
    sub.status === "suspended" || sub.status === "cancelled" || sub.status === "past_due";
  const periodDate = sub.subscriptionRenewsAt
    ? new Date(sub.subscriptionRenewsAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  let detail = "";
  if (sub.status === "trialing" && sub.trialEndsAt) {
    detail = ` — trial ends ${new Date(sub.trialEndsAt).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    })}`;
  } else if (sub.status === "active" && sub.cancelAtPeriodEnd && periodDate) {
    detail = ` — expires on ${periodDate} due to cancellation`;
  } else if (sub.status === "active" && periodDate) {
    detail = ` — renews on ${periodDate}`;
  }

  return (
    <>
      Current status:{" "}
      <span className={`badge ${blocked ? "badge-blocked" : "badge-active"}`}>{sub.status}</span>
      {detail}
    </>
  );
}

interface FailedLoginEvent {
  id: string;
  username: string;
  failureReason: string | null;
  failureReasonLabel: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

interface UserDetail {
  user: {
    id: string;
    username: string;
    displayName: string;
    role: UserRole;
    status: string;
    mustResetPassword: boolean;
    createdAt: string;
    lastLoginAt: string | null;
    lastActiveAt: string | null;
    deletedAt: string | null;
    blockedAt: string | null;
    blockedReason: string | null;
    email: string | null;
    coachCode: string | null;
  };
  failedLogins: FailedLoginEvent[];
  loginLockout: {
    active: boolean;
    retryAfterSec: number | null;
    recentRateLimitFailures: number;
  };
  subscription: CoachSubscription | null;
  stats: {
    dailyLogCount: number;
    workoutSessionCount: number;
    hasRoadmap: boolean;
  };
}

export function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<UserDetail | null>(null);
  const [error, setError] = useState("");
  const [blockReason, setBlockReason] = useState("");
  const [hardConfirm, setHardConfirm] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [forceResetOnLogin, setForceResetOnLogin] = useState(false);
  const [role, setRole] = useState<UserRole>("user");
  const [subStatus, setSubStatus] = useState<CoachSubscriptionStatus>("complimentary");
  const [subReason, setSubReason] = useState("");
  const [subBillingEnabled, setSubBillingEnabled] = useState(false);
  const [subTrialEndsAt, setSubTrialEndsAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [openingCoach, setOpeningCoach] = useState(false);
  const [billingReminderMessage, setBillingReminderMessage] = useState("");
  const [billingReminderError, setBillingReminderError] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError("");
    try {
      const res = await apiFetch<UserDetail>(`/users/${id}`);
      setData(res);
      setRole(res.user.role);
      if (res.subscription) {
        setSubStatus(res.subscription.status);
        setSubReason(res.subscription.suspendedReason ?? "");
        setSubBillingEnabled(res.subscription.billingEnabled);
        setSubTrialEndsAt(
          res.subscription.trialEndsAt
            ? res.subscription.trialEndsAt.slice(0, 10)
            : ""
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load user.");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function unlockLogin() {
    if (!id) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/users/${id}/unlock-login`, { method: "POST" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not unlock sign-in.");
    } finally {
      setBusy(false);
    }
  }

  async function patchStatus(status: "active" | "blocked") {
    if (!id) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${id}/status`, {
        method: "PATCH",
        body: { status, reason: blockReason || undefined },
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function setPassword(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${id}/password`, {
        method: "PATCH",
        body: { password: newPassword, forceResetOnLogin },
      });
      setNewPassword("");
      setForceResetOnLogin(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not set password.");
    } finally {
      setBusy(false);
    }
  }

  async function saveRole() {
    if (!id || !data || role === data.user.role) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${id}/role`, {
        method: "PATCH",
        body: { role },
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update role.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleMustReset(force: boolean) {
    if (!id) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${id}/must-reset-password`, {
        method: "PATCH",
        body: { mustResetPassword: force },
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update reset flag.");
    } finally {
      setBusy(false);
    }
  }

  async function softDelete() {
    if (!id || !confirm("Soft-delete this user? They cannot log in until restored.")) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed.");
    } finally {
      setBusy(false);
    }
  }

  async function saveSubscription() {
    if (!id || !data || data.user.role !== "coach") return;
    setBusy(true);
    try {
      await apiFetch(`/users/${id}/subscription`, {
        method: "PATCH",
        body: {
          status: subStatus,
          reason:
            subStatus === "suspended" || subStatus === "past_due"
              ? subReason.trim() || undefined
              : undefined,
          billingEnabled: subBillingEnabled,
          trialEndsAt:
            subStatus === "trialing" && subTrialEndsAt
              ? `${subTrialEndsAt}T12:00:00.000Z`
              : null,
        },
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update subscription.");
    } finally {
      setBusy(false);
    }
  }

  async function sendBillingReminder() {
    if (!id) return;
    setBusy(true);
    setBillingReminderMessage("");
    setBillingReminderError(false);
    try {
      const res = await apiFetch<{ ok: boolean; message?: string }>(
        `/users/${id}/billing-reminder`,
        { method: "POST" }
      );
      setBillingReminderMessage(res.message ?? "Billing reminder sent.");
    } catch (e) {
      setBillingReminderError(true);
      setBillingReminderMessage(
        e instanceof Error ? e.message : "Could not send billing reminder."
      );
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    if (!id) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${id}/restore`, { method: "POST" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Restore failed.");
    } finally {
      setBusy(false);
    }
  }

  async function hardDelete(e: FormEvent) {
    e.preventDefault();
    if (!id || !data) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${id}?hard=1`, {
        method: "DELETE",
        body: { confirmUsername: hardConfirm },
      });
      window.location.href = `${import.meta.env.BASE_URL}users`.replace(/\/+/g, "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hard delete failed.");
    } finally {
      setBusy(false);
    }
  }

  async function clearStripeLink() {
    if (!id || !confirm("Clear Stripe customer/subscription IDs for this coach?")) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${id}/subscription`, {
        method: "PATCH",
        body: {
          status: subStatus,
          billingEnabled: subBillingEnabled,
          trialEndsAt:
            subStatus === "trialing" && subTrialEndsAt
              ? `${subTrialEndsAt}T12:00:00.000Z`
              : null,
          clearStripeIds: true,
        },
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not clear Stripe linkage.");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <p className="muted">{error || "Loading…"}</p>;

  const u = data.user;
  const isDeleted = Boolean(u.deletedAt);
  const isBlocked = u.status === "blocked";
  const subscriptionTrialIso = data.subscription?.trialEndsAt?.slice(0, 10) ?? "";
  const subscriptionDirty =
    Boolean(data.subscription) &&
    (subStatus !== data.subscription!.status ||
      subBillingEnabled !== data.subscription!.billingEnabled ||
      subTrialEndsAt !== subscriptionTrialIso ||
      ((subStatus === "suspended" || subStatus === "past_due") &&
        subReason !== (data.subscription!.suspendedReason ?? "")));
  const showBillingReminder =
    Boolean(data.subscription) &&
    (data.subscription!.status === "past_due" ||
      data.subscription!.status === "suspended" ||
      data.subscription!.status === "cancelled" ||
      (data.subscription!.status === "trialing" && data.subscription!.billingEnabled));
  const showLoginUnlock =
    data.loginLockout.active ||
    data.loginLockout.recentRateLimitFailures > 0 ||
    data.failedLogins.some((e) => e.failureReason === "rate_limited");

  return (
    <>
      <p>
        <Link to="/users">← Users</Link>
      </p>
      <div className="page-header">
        <div>
          <h1>{u.displayName}</h1>
          <span className="muted">@{u.username}</span>
        </div>
        {canOpenCoachDashboard(u) ? (
          <button
            type="button"
            className="btn"
            disabled={openingCoach || busy}
            onClick={() => {
              setOpeningCoach(true);
              setError("");
              void openCoachDashboard(u.id)
                .catch((e) =>
                  setError(e instanceof Error ? e.message : "Could not open coach dashboard.")
                )
                .finally(() => setOpeningCoach(false));
            }}
          >
            {openingCoach ? "Opening…" : "Open coach dashboard"}
          </button>
        ) : null}
      </div>
      {error ? <p className="error">{error}</p> : null}

      <div className="card">
        <h2>Account</h2>
        <p>
          Status: <strong>{isDeleted ? "deleted" : u.status}</strong> · Role:{" "}
          <strong>{u.role}</strong>
          {u.mustResetPassword ? (
            <>
              {" "}
              · <span className="badge badge-blocked">must reset password</span>
            </>
          ) : null}
        </p>
        <p className="muted">Created {new Date(u.createdAt).toLocaleString()}</p>
        <p className="muted">
          Last login {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "never"}
        </p>
        <p className="muted">
          Last active{" "}
          {u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleString() : "no recorded activity"}
        </p>
        {u.email ? <p className="muted">Email: {u.email}</p> : null}
        {u.role === "coach" && u.coachCode ? (
          <p className="muted">
            Coach code: <strong>{u.coachCode}</strong>
          </p>
        ) : null}
        {u.blockedReason ? <p className="muted">Block reason: {u.blockedReason}</p> : null}
      </div>

      <div className="card">
        <h2>Failed sign-in attempts</h2>
        {data.loginLockout.active ? (
          <p className="error">
            Sign-in is rate-limited on this server
            {data.loginLockout.retryAfterSec
              ? ` (retry in ~${Math.ceil(data.loginLockout.retryAfterSec / 60)} min)`
              : ""}
            .
          </p>
        ) : data.loginLockout.recentRateLimitFailures > 0 ? (
          <p className="muted">
            Recent rate-limited sign-in attempts in the last 15 minutes. If the user still cannot
            sign in, clear the lock below.
          </p>
        ) : null}
        {showLoginUnlock ? (
          <div className="actions" style={{ marginBottom: "0.75rem" }}>
            <button type="button" className="btn" disabled={busy} onClick={unlockLogin}>
              Unlock sign-in (clear rate limit)
            </button>
          </div>
        ) : null}
        {data.failedLogins.length === 0 ? (
          <p className="muted">No failed sign-in attempts recorded.</p>
        ) : (
          <ul className="activity-list">
            {data.failedLogins.map((e) => (
              <li key={e.id}>
                <strong>{e.failureReasonLabel}</strong>
                {e.username !== u.username ? <> · tried as {e.username}</> : null}
                {e.ipAddress ? <> · {e.ipAddress}</> : null} ·{" "}
                {new Date(e.createdAt).toLocaleString()}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!isDeleted ? (
        <div className="card">
          <h2>Security</h2>
          <div className="field">
            <label>Account type</label>
            <select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="user">User</option>
              <option value="coach">Coach</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy || role === u.role}
            onClick={saveRole}
          >
            Save account type
          </button>

          <form onSubmit={setPassword} style={{ marginTop: "1rem" }}>
            <div className="field">
              <label>New password (min 6 characters)</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>
            <label className="muted">
              <input
                type="checkbox"
                checked={forceResetOnLogin}
                onChange={(e) => setForceResetOnLogin(e.target.checked)}
              />{" "}
              Require password change on next sign-in
            </label>
            <div className="actions">
              <button type="submit" className="btn" disabled={busy || newPassword.length < 6}>
                Set password
              </button>
            </div>
          </form>

          <div className="actions" style={{ marginTop: "0.75rem" }}>
            {u.mustResetPassword ? (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => toggleMustReset(false)}
              >
                Clear forced reset
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => toggleMustReset(true)}
              >
                Force password reset on next sign-in
              </button>
            )}
          </div>
        </div>
      ) : null}

      {u.role === "coach" && data.subscription ? (
        <div className="card">
          <h2>Coach subscription</h2>
          <p className="muted">
            Per-coach billing override. Platform defaults are in{" "}
            <Link to="/billing">Billing</Link>. Use <strong>complimentary</strong> for free pilot
            access.
          </p>
          <p>
            {formatAdminSubscriptionStatus(data.subscription)}
            {data.subscription.billingEnabled
              ? " · trial enforcement on"
              : " · trial enforcement off"}
          </p>
          {data.subscription.suspendedAt ? (
            <p className="muted">
              Suspended {new Date(data.subscription.suspendedAt).toLocaleString()}
              {data.subscription.suspendedReason
                ? ` — ${data.subscription.suspendedReason}`
                : ""}
            </p>
          ) : null}
          {(data.subscription.stripeCustomerId || data.subscription.stripeSubscriptionId) ? (
            <p className="muted" style={{ fontSize: "0.8125rem" }}>
              Stripe customer: {data.subscription.stripeCustomerId ?? "—"}
              <br />
              Stripe subscription: {data.subscription.stripeSubscriptionId ?? "—"}
            </p>
          ) : null}
          <div className="field">
            <label>Status</label>
            <select
              value={subStatus}
              onChange={(e) => {
                const next = e.target.value as CoachSubscriptionStatus;
                setSubStatus(next);
                if (next === "active" || next === "complimentary") {
                  setSubTrialEndsAt("");
                }
              }}
            >
              <option value="complimentary">complimentary (free access)</option>
              <option value="trialing">trialing</option>
              <option value="active">active (paid)</option>
              <option value="past_due">past_due (blocked)</option>
              <option value="suspended">suspended (blocked)</option>
              <option value="cancelled">cancelled (blocked)</option>
            </select>
          </div>
          {subStatus === "trialing" ? (
            <div className="field">
              <label>Trial end date (optional)</label>
              <input
                type="date"
                value={subTrialEndsAt}
                onChange={(e) => setSubTrialEndsAt(e.target.value)}
              />
            </div>
          ) : null}
          {subStatus === "suspended" || subStatus === "past_due" ? (
            <div className="field">
              <label>Block reason (optional)</label>
              <input value={subReason} onChange={(e) => setSubReason(e.target.value)} />
            </div>
          ) : null}
          <label className="muted">
            <input
              type="checkbox"
              checked={subBillingEnabled}
              onChange={(e) => setSubBillingEnabled(e.target.checked)}
            />{" "}
            Enforce billing for this coach (trial expiry blocks portal when global billing is on)
          </label>
          <div className="actions" style={{ marginTop: "0.75rem" }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy || !subscriptionDirty}
              onClick={saveSubscription}
            >
              Save subscription
            </button>
            {data.subscription.stripeCustomerId || data.subscription.stripeSubscriptionId ? (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={clearStripeLink}
              >
                Clear Stripe linkage
              </button>
            ) : null}
            {showBillingReminder ? (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy || !u.email}
                onClick={sendBillingReminder}
                title={u.email ? undefined : "Coach has no email on file"}
              >
                Send billing reminder
              </button>
            ) : null}
          </div>
          {billingReminderMessage ? (
            <p className={billingReminderError ? "error" : "muted"} style={{ marginTop: "0.5rem" }}>
              {billingReminderMessage}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="card">
        <h2>Usage</h2>
        <p>Daily logs: {data.stats.dailyLogCount}</p>
        <p>Workout sessions: {data.stats.workoutSessionCount}</p>
        <p>Coaching roadmap: {data.stats.hasRoadmap ? "yes" : "no"}</p>
      </div>

      <div className="card">
        <h2>Actions</h2>
        {!isDeleted ? (
          <>
            {isBlocked ? (
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => patchStatus("active")}
              >
                Unblock
              </button>
            ) : (
              <>
                <div className="field">
                  <label>Block reason (optional)</label>
                  <input value={blockReason} onChange={(e) => setBlockReason(e.target.value)} />
                </div>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={busy}
                  onClick={() => patchStatus("blocked")}
                >
                  Block user
                </button>
              </>
            )}
            <div className="actions">
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={softDelete}>
                Soft delete
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="btn" disabled={busy} onClick={restore}>
            Restore account
          </button>
        )}

        <form
          className="card"
          style={{ marginTop: "1rem", borderColor: "var(--danger)" }}
          onSubmit={hardDelete}
        >
          <h3 style={{ color: "var(--danger)" }}>Hard delete</h3>
          <p className="muted">
            Permanently removes this account and all user data. Cannot be undone.
          </p>
          <div className="field">
            <label>Type username to confirm: {u.username}</label>
            <input value={hardConfirm} onChange={(e) => setHardConfirm(e.target.value)} required />
          </div>
          <button
            type="submit"
            className="btn btn-danger"
            disabled={busy || hardConfirm !== u.username}
          >
            Hard delete forever
          </button>
        </form>
      </div>
    </>
  );
}

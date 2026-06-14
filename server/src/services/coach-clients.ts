import { query } from "../db.js";
import {
  coachClientsTableExists,
  userProfileSelectColumns,
  usersHasAdminProfileColumns,
  usersHasEmail,
  usersHasMustResetPassword,
} from "../lib/db-schema.js";
import { emailProviderReady } from "../lib/email-config.js";
import { getAppPublicUrl } from "../lib/app-url.js";
import { jsonError } from "../lib/http.js";
import { hashPassword } from "../lib/password.js";
import {
  normalizeEmail,
  normalizeUsername,
  slugUserId,
  validateEmail,
  validatePassword,
  type UserRole,
} from "../lib/user-account.js";
import { assertCoachCanAccessClient } from "./coaching-access.js";
import { generateInvitePassword, sendClientInviteEmail } from "./client-invite.js";
import { createCoachClientLinkRequest } from "./coach-client-link-request.js";
import { getCoachPortal } from "./coach-portals.js";

export type CoachClientLinkStatus = "active" | "paused" | "archived";

export interface CoachClientSummary {
  id: string;
  username: string;
  displayName: string;
  linkStatus: CoachClientLinkStatus;
  coachManagesPlans: boolean;
  assignedAt: string;
  lastCheckInDate: string | null;
  lastCheckInLabel: string;
  lastActiveAt: string | null;
  lastActiveLabel: string;
  adherencePercent: number;
  activeProgramName: string | null;
}

function formatLastCheckIn(date: string | null): string {
  if (!date) return "Never";
  const d = new Date(`${date}T12:00:00Z`);
  const today = new Date();
  today.setUTCHours(12, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - d.getTime()) / 86400000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function formatLastActive(iso: string | null): string {
  if (!iso) return "Never";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "Never";
  const diffMin = Math.floor((Date.now() - then) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

async function adherenceForUser(userId: string): Promise<number> {
  const res = await query<{ c: string }>(
    `SELECT COUNT(DISTINCT date)::text AS c
     FROM daily_log
     WHERE user_id = $1
       AND date >= CURRENT_DATE - INTERVAL '6 days'
       AND submitted_at IS NOT NULL`,
    [userId]
  );
  const days = Number(res.rows[0]?.c) || 0;
  return Math.min(100, Math.round((days / 7) * 100));
}

async function activeProgramName(userId: string): Promise<string | null> {
  const res = await query<{ name: string }>(
    `SELECT name FROM workout_programs
     WHERE user_id = $1 AND is_active = TRUE
     LIMIT 1`,
    [userId]
  );
  return res.rows[0]?.name ?? null;
}

function mapRow(row: {
  id: string;
  username: string;
  display_name: string;
  link_status: string;
  coach_manages_plans: boolean;
  assigned_at: Date;
  last_check_in_date: string | null;
  last_active_at: Date | null;
}): CoachClientSummary {
  const lastDate = row.last_check_in_date
    ? String(row.last_check_in_date).slice(0, 10)
    : null;
  const lastActiveAt = row.last_active_at?.toISOString() ?? null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    linkStatus: row.link_status as CoachClientLinkStatus,
    coachManagesPlans: row.coach_manages_plans,
    assignedAt: row.assigned_at.toISOString(),
    lastCheckInDate: lastDate,
    lastCheckInLabel: formatLastCheckIn(lastDate),
    lastActiveAt,
    lastActiveLabel: formatLastActive(lastActiveAt),
    adherencePercent: 0,
    activeProgramName: null,
  };
}

export async function listCoachClients(
  coachId: string,
  isAdmin: boolean,
  opts: { status?: string; q?: string; attention?: boolean }
): Promise<CoachClientSummary[]> {
  if (!(await coachClientsTableExists())) {
    jsonError(503, "Coaching is not set up yet. Run database migrations.");
  }

  const hasDeleted = await usersHasAdminProfileColumns();
  const conditions: string[] = [];
  const params: unknown[] = [];

  params.push(coachId);
  conditions.push(`cc.coach_id = $${params.length}`);

  if (opts.status === "active" || opts.status === "paused" || opts.status === "archived") {
    params.push(opts.status);
    conditions.push(`cc.status = $${params.length}`);
  } else if (!opts.status) {
    conditions.push(`cc.status = 'active'`);
  }

  if (opts.q) {
    params.push(`%${opts.q.toLowerCase()}%`);
    conditions.push(
      `(LOWER(u.username) LIKE $${params.length} OR LOWER(u.display_name) LIKE $${params.length})`
    );
  }

  if (hasDeleted) {
    conditions.push("u.deleted_at IS NULL");
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query<{
    id: string;
    username: string;
    display_name: string;
    link_status: string;
    coach_manages_plans: boolean;
    assigned_at: Date;
    last_check_in_date: string | null;
    last_active_at: Date | null;
  }>(
    `SELECT u.id, u.username, u.display_name, cc.status AS link_status,
            cc.coach_manages_plans, cc.assigned_at, u.last_active_at,
            (SELECT MAX(dl.date)::text FROM daily_log dl
             WHERE dl.user_id = u.id AND dl.submitted_at IS NOT NULL) AS last_check_in_date
     FROM coach_clients cc
     JOIN users u ON u.id = cc.client_id
     ${where}
     ORDER BY u.display_name, u.username`,
    params
  );

  const clients = await Promise.all(
    res.rows.map(async (row) => {
      const base = mapRow(row);
      const [adherence, program] = await Promise.all([
        adherenceForUser(row.id),
        activeProgramName(row.id),
      ]);
      return { ...base, adherencePercent: adherence, activeProgramName: program };
    })
  );

  if (opts.attention) {
    return clients.filter((c) => {
      if (c.adherencePercent < 70) return true;
      if (!c.lastCheckInDate) return true;
      const d = new Date(`${c.lastCheckInDate}T12:00:00Z`);
      const days = Math.round((Date.now() - d.getTime()) / 86400000);
      return days >= 2;
    });
  }

  return clients;
}

export async function getCoachClient(
  coachId: string,
  clientId: string,
  isAdmin: boolean
): Promise<CoachClientSummary> {
  await assertCoachCanAccessClient(coachId, clientId, isAdmin);

  const hasDeleted = await usersHasAdminProfileColumns();
  const deletedClause = hasDeleted ? "AND u.deleted_at IS NULL" : "";

  const res = await query<{
    id: string;
    username: string;
    display_name: string;
    link_status: string;
    coach_manages_plans: boolean;
    assigned_at: Date;
    last_check_in_date: string | null;
    last_active_at: Date | null;
  }>(
    `SELECT u.id, u.username, u.display_name, cc.status AS link_status,
            cc.coach_manages_plans, cc.assigned_at, u.last_active_at,
            (SELECT MAX(dl.date)::text FROM daily_log dl
             WHERE dl.user_id = u.id AND dl.submitted_at IS NOT NULL) AS last_check_in_date
     FROM coach_clients cc
     JOIN users u ON u.id = cc.client_id
     WHERE cc.client_id = $1 ${deletedClause}
     LIMIT 1`,
    [clientId]
  );

  const row = res.rows[0];
  if (!row) {
    jsonError(404, "Client not found.");
  }

  const base = mapRow(row);
  const [adherence, program] = await Promise.all([
    adherenceForUser(row.id),
    activeProgramName(row.id),
  ]);
  return { ...base, adherencePercent: adherence, activeProgramName: program };
}

export interface LinkOrCreateCoachClientResult {
  client?: CoachClientSummary;
  inviteSent: boolean;
  inviteError?: string;
  linkRequestSent?: boolean;
  linkRequestError?: string;
  pendingApproval?: boolean;
}

async function resolveCoachInvitePortalUrl(coachId: string): Promise<string> {
  const portal = await getCoachPortal(coachId);
  if (portal?.status === "active" && portal.portalUrl) {
    return portal.portalUrl;
  }
  return getAppPublicUrl();
}

async function fetchCoachDisplayName(coachId: string): Promise<string> {
  const res = await query<{ display_name: string }>(
    `SELECT display_name FROM users WHERE id = $1 LIMIT 1`,
    [coachId]
  );
  return res.rows[0]?.display_name?.trim() ?? "Your coach";
}

export async function linkOrCreateCoachClient(
  coachId: string,
  isAdmin: boolean,
  body: Record<string, unknown>
): Promise<LinkOrCreateCoachClientResult> {
  if (!(await coachClientsTableExists())) {
    jsonError(503, "Coaching is not set up yet. Run database migrations.");
  }

  const username = normalizeUsername(String(body.username ?? ""));
  const displayNameInput = String(body.displayName ?? "").trim();
  const emailInput = String(body.email ?? "").trim();
  const password = String(body.password ?? "");
  const coachManagesPlans = body.coachManagesPlans !== false;
  const mustResetPassword = body.mustResetPassword === true;
  const inviteByEmail = Boolean(emailInput && !password);
  const creatingNew = Boolean(password) || inviteByEmail;
  const targetCoachId = coachId;

  if (!username || !/^[a-z0-9_-]{2,64}$/.test(username)) {
    jsonError(400, "Username must be 2–64 characters (letters, numbers, underscore, hyphen).");
  }

  if (inviteByEmail) {
    if (!(await usersHasEmail())) {
      jsonError(503, "Email is not set up yet. Run database migrations.");
    }
    if (!emailProviderReady()) {
      jsonError(
        503,
        "Email is not configured on the server. Ask your administrator to set up Resend before inviting clients."
      );
    }
    try {
      validateEmail(emailInput);
    } catch (e) {
      jsonError(400, e instanceof Error ? e.message : "Invalid email.");
    }
  }

  let normalizedEmail: string | null = null;
  if (emailInput) {
    normalizedEmail = normalizeEmail(emailInput);
  }

  const profileCols = await userProfileSelectColumns();
  const userId = slugUserId(username);
  const userRes = await query<{ id: string; role: string; display_name: string }>(
    `SELECT id, display_name, ${profileCols}
     FROM users WHERE username = $1 OR id = $2 LIMIT 1`,
    [username, userId]
  );

  let clientId: string;
  let inviteSent = false;
  let inviteError: string | undefined;

  if (creatingNew) {
    if (userRes.rows[0]) {
      jsonError(409, "That username is already taken.");
    }

    if (normalizedEmail && (await usersHasEmail())) {
      const emailTaken = await query<{ id: string }>(
        `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
        [normalizedEmail]
      );
      if (emailTaken.rows[0]) {
        jsonError(409, "That email is already registered.");
      }
    }

    clientId = userId;
    const displayName = displayNameInput || username;
    const passwordToUse = inviteByEmail ? generateInvitePassword() : password;
    try {
      validatePassword(passwordToUse);
    } catch (e) {
      jsonError(400, e instanceof Error ? e.message : "Invalid password.");
    }

    const passwordHash = hashPassword(passwordToUse);
    const hasMustReset = await usersHasMustResetPassword();
    const hasEmail = await usersHasEmail();
    const resetOnLogin = inviteByEmail ? true : mustResetPassword;

    if (hasEmail && hasMustReset) {
      await query(
        `INSERT INTO users (id, username, display_name, password_hash, email, role, status, must_reset_password)
         VALUES ($1, $2, $3, $4, $5, 'user', 'active', $6)`,
        [clientId, username, displayName, passwordHash, normalizedEmail, resetOnLogin]
      );
    } else if (hasEmail) {
      await query(
        `INSERT INTO users (id, username, display_name, password_hash, email, role, status)
         VALUES ($1, $2, $3, $4, $5, 'user', 'active')`,
        [clientId, username, displayName, passwordHash, normalizedEmail]
      );
    } else if (hasMustReset) {
      await query(
        `INSERT INTO users (id, username, display_name, password_hash, role, status, must_reset_password)
         VALUES ($1, $2, $3, $4, 'user', 'active', $5)`,
        [clientId, username, displayName, passwordHash, resetOnLogin]
      );
    } else {
      await query(
        `INSERT INTO users (id, username, display_name, password_hash, role, status)
         VALUES ($1, $2, $3, $4, 'user', 'active')`,
        [clientId, username, displayName, passwordHash]
      );
    }

    await query(
      `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
       VALUES ($1, $2, 'active', $3)`,
      [targetCoachId, clientId, coachManagesPlans]
    );

    if (inviteByEmail && normalizedEmail) {
      try {
        const [coachDisplayName, portalBaseUrl] = await Promise.all([
          fetchCoachDisplayName(targetCoachId),
          resolveCoachInvitePortalUrl(targetCoachId),
        ]);
        await sendClientInviteEmail({
          clientEmail: normalizedEmail,
          clientDisplayName: displayName,
          coachDisplayName,
          portalBaseUrl,
          userId: clientId,
        });
        inviteSent = true;
      } catch (err) {
        inviteError =
          err instanceof Error ? err.message : "Could not send invitation email.";
      }
    }
  } else {
    if (!userRes.rows[0]) {
      jsonError(
        404,
        "No account found with that username. Enter an email to invite a new client."
      );
    }
    const existing = userRes.rows[0];
    if ((existing.role as UserRole) === "admin" || (existing.role as UserRole) === "coach") {
      jsonError(400, "Cannot add an admin or coach account as a client.");
    }
    clientId = existing.id;

    const link = await query<{ coach_id: string }>(
      `SELECT coach_id FROM coach_clients WHERE client_id = $1 LIMIT 1`,
      [clientId]
    );
    if (link.rows[0] && link.rows[0].coach_id !== targetCoachId) {
      jsonError(409, "This user is already assigned to another coach.");
    }
    if (link.rows[0]) {
      await query(
        `UPDATE coach_clients SET status = 'active', coach_manages_plans = $3
         WHERE client_id = $1 AND coach_id = $2`,
        [clientId, targetCoachId, coachManagesPlans]
      );
    } else {
      const linkRequest = await createCoachClientLinkRequest({
        coachId: targetCoachId,
        clientId,
        clientDisplayName: existing.display_name?.trim() || username,
        coachManagesPlans,
      });
      return {
        inviteSent: false,
        pendingApproval: true,
        linkRequestSent: linkRequest.linkRequestSent,
        linkRequestError: linkRequest.linkRequestError,
      };
    }
  }

  const client = await getCoachClient(coachId, clientId, isAdmin);
  return { client, inviteSent, inviteError };
}

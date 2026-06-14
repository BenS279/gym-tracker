import crypto from "node:crypto";
import { query } from "../db.js";
import { acceptCoachLinkUrlForSite, getAppPublicUrl } from "../lib/app-url.js";
import { coachClientLinkRequestsTableExists, usersHasEmail } from "../lib/db-schema.js";
import { emailProviderReady } from "../lib/email-config.js";
import { jsonError } from "../lib/http.js";
import { getCoachPortal } from "./coach-portals.js";
import { sendEmail } from "./email.js";

const LINK_REQUEST_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function generateToken(): string {
  return crypto.randomBytes(32).toString("base64url");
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
  return res.rows[0]?.display_name?.trim() || "Your coach";
}

async function fetchClientEmail(clientId: string): Promise<string | null> {
  if (!(await usersHasEmail())) return null;
  const res = await query<{ email: string | null }>(
    `SELECT email FROM users WHERE id = $1 LIMIT 1`,
    [clientId]
  );
  const email = res.rows[0]?.email?.trim().toLowerCase();
  return email || null;
}

export async function sendCoachClientLinkRequestEmail(input: {
  clientEmail: string;
  clientDisplayName: string;
  coachDisplayName: string;
  portalBaseUrl: string;
  token: string;
}): Promise<void> {
  const acceptUrl = acceptCoachLinkUrlForSite(input.portalBaseUrl, input.token);
  const coachName = input.coachDisplayName.trim() || "A coach";
  const greeting = input.clientDisplayName.trim() || "there";

  await sendEmail({
    to: input.clientEmail,
    subject: `${coachName} wants to connect with you on YourPT.app`,
    text: [
      `Hi ${greeting},`,
      "",
      `${coachName} has requested to add you to their coaching roster on YourPT.app.`,
      "",
      "If you agree, open this link to approve the connection:",
      acceptUrl,
      "",
      "This link expires in 7 days.",
      "",
      "If you do not know this coach, you can ignore this email and nothing will change.",
    ].join("\n"),
  });
}

export async function createCoachClientLinkRequest(input: {
  coachId: string;
  clientId: string;
  clientDisplayName: string;
  coachManagesPlans: boolean;
}): Promise<{ linkRequestSent: boolean; linkRequestError?: string }> {
  if (!(await coachClientLinkRequestsTableExists())) {
    jsonError(
      503,
      "Client link approvals are not set up yet. Run: cd server && npm run db:migrate"
    );
  }
  if (!(await usersHasEmail())) {
    jsonError(503, "Email is not set up yet. Run database migrations.");
  }
  if (!emailProviderReady()) {
    jsonError(
      503,
      "Email is not configured on the server. Ask your administrator to set up Resend before linking existing clients."
    );
  }

  const clientEmail = await fetchClientEmail(input.clientId);
  if (!clientEmail) {
    jsonError(
      400,
      "This member has no email on their account. Ask them to add an email under Profile in the app before you can link them."
    );
  }

  const token = generateToken();
  const tokenHash = hashToken(token);
  const id = crypto.randomBytes(16).toString("hex");
  const expiresAt = new Date(Date.now() + LINK_REQUEST_TTL_MS);

  await query(
    `UPDATE coach_client_link_requests
     SET status = 'cancelled', responded_at = NOW()
     WHERE client_id = $1 AND status = 'pending'`,
    [input.clientId]
  );

  await query(
    `INSERT INTO coach_client_link_requests (
       id, coach_id, client_id, token_hash, coach_manages_plans, status, expires_at
     ) VALUES ($1, $2, $3, $4, $5, 'pending', $6)`,
    [id, input.coachId, input.clientId, tokenHash, input.coachManagesPlans, expiresAt]
  );

  try {
    const [coachDisplayName, portalBaseUrl] = await Promise.all([
      fetchCoachDisplayName(input.coachId),
      resolveCoachInvitePortalUrl(input.coachId),
    ]);
    await sendCoachClientLinkRequestEmail({
      clientEmail,
      clientDisplayName: input.clientDisplayName,
      coachDisplayName,
      portalBaseUrl,
      token,
    });
    return { linkRequestSent: true };
  } catch (err) {
    await query(
      `UPDATE coach_client_link_requests
       SET status = 'cancelled', responded_at = NOW()
       WHERE id = $1`,
      [id]
    );
    return {
      linkRequestSent: false,
      linkRequestError:
        err instanceof Error ? err.message : "Could not send approval email.",
    };
  }
}

export async function previewCoachClientLinkRequest(token: string): Promise<{
  coachDisplayName: string;
  clientDisplayName: string;
  expired: boolean;
}> {
  if (!(await coachClientLinkRequestsTableExists())) {
    jsonError(503, "Client link approvals are not set up yet.");
  }

  const tokenHash = hashToken(token.trim());
  const res = await query<{
    coach_id: string;
    client_id: string;
    expires_at: Date;
    coach_display_name: string;
    client_display_name: string;
  }>(
    `SELECT r.coach_id, r.client_id, r.expires_at,
            coach.display_name AS coach_display_name,
            client.display_name AS client_display_name
     FROM coach_client_link_requests r
     JOIN users coach ON coach.id = r.coach_id
     JOIN users client ON client.id = r.client_id
     WHERE r.token_hash = $1 AND r.status = 'pending'
     LIMIT 1`,
    [tokenHash]
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(404, "This link is invalid or has already been used.");
  }

  const expired = row.expires_at.getTime() <= Date.now();
  if (expired) {
    await query(
      `UPDATE coach_client_link_requests
       SET status = 'expired', responded_at = NOW()
       WHERE token_hash = $1 AND status = 'pending'`,
      [tokenHash]
    );
  }

  return {
    coachDisplayName: row.coach_display_name?.trim() || "Your coach",
    clientDisplayName: row.client_display_name?.trim() || "Member",
    expired,
  };
}

export async function acceptCoachClientLinkRequest(token: string): Promise<{
  coachDisplayName: string;
  clientDisplayName: string;
}> {
  if (!(await coachClientLinkRequestsTableExists())) {
    jsonError(503, "Client link approvals are not set up yet.");
  }

  const tokenHash = hashToken(token.trim());
  const res = await query<{
    id: string;
    coach_id: string;
    client_id: string;
    coach_manages_plans: boolean;
    coach_display_name: string;
    client_display_name: string;
  }>(
    `UPDATE coach_client_link_requests r
     SET status = 'accepted', responded_at = NOW()
     FROM users coach, users client
     WHERE r.token_hash = $1
       AND r.status = 'pending'
       AND r.expires_at > NOW()
       AND coach.id = r.coach_id
       AND client.id = r.client_id
     RETURNING r.id, r.coach_id, r.client_id, r.coach_manages_plans,
               coach.display_name AS coach_display_name,
               client.display_name AS client_display_name`,
    [tokenHash]
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(404, "This link is invalid, expired, or has already been used.");
  }

  const otherCoach = await query<{ coach_id: string }>(
    `SELECT coach_id FROM coach_clients WHERE client_id = $1 LIMIT 1`,
    [row.client_id]
  );
  if (otherCoach.rows[0] && otherCoach.rows[0].coach_id !== row.coach_id) {
    jsonError(409, "You are already linked to another coach.");
  }

  if (!otherCoach.rows[0]) {
    await query(
      `INSERT INTO coach_clients (coach_id, client_id, status, coach_manages_plans)
       VALUES ($1, $2, 'active', $3)`,
      [row.coach_id, row.client_id, row.coach_manages_plans]
    );
  } else {
    await query(
      `UPDATE coach_clients
       SET status = 'active', coach_manages_plans = $3
       WHERE client_id = $1 AND coach_id = $2`,
      [row.client_id, row.coach_id, row.coach_manages_plans]
    );
  }

  await query(
    `UPDATE coach_client_link_requests
     SET status = 'cancelled', responded_at = NOW()
     WHERE client_id = $1 AND status = 'pending' AND id <> $2`,
    [row.client_id, row.id]
  );

  return {
    coachDisplayName: row.coach_display_name?.trim() || "Your coach",
    clientDisplayName: row.client_display_name?.trim() || "Member",
  };
}

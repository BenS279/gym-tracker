import crypto from "node:crypto";
import { recoverPasswordUrlForSite } from "../lib/app-url.js";
import { createPasswordResetToken } from "../lib/password-reset-token.js";
import { resolveCoachPortalBaseUrl } from "../lib/coach-portal-url.js";
import { renderCoachAutomatedEmail } from "./coach-email-settings.js";
import { sendEmail } from "./email.js";

/** Client invite links stay valid for 7 days. */
const CLIENT_INVITE_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function sendClientInviteEmail(input: {
  coachId: string;
  clientEmail: string;
  clientDisplayName: string;
  coachDisplayName: string;
  userId: string;
}): Promise<{ id?: string }> {
  const portalBaseUrl = await resolveCoachPortalBaseUrl(input.coachId);
  const token = await createPasswordResetToken(input.userId, CLIENT_INVITE_TOKEN_TTL_MS);
  const setPasswordUrl = recoverPasswordUrlForSite(portalBaseUrl, token);
  const coachName = input.coachDisplayName.trim() || "Your coach";
  const greeting = input.clientDisplayName.trim() || "there";

  const rendered = await renderCoachAutomatedEmail(input.coachId, "client_invite", {
    clientName: greeting,
    coachName,
    actionUrl: setPasswordUrl,
  });

  const result = await sendEmail({
    to: input.clientEmail,
    subject: rendered.subject,
    text: rendered.text,
  });

  return { id: result.id };
}

export function generateInvitePassword(): string {
  const base = crypto.randomBytes(18).toString("base64url");
  return `${base}A1`;
}

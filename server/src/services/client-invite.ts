import crypto from "node:crypto";
import { recoverPasswordUrlForSite } from "../lib/app-url.js";
import { createPasswordResetToken } from "../lib/password-reset-token.js";
import { sendEmail } from "./email.js";

/** Client invite links stay valid for 7 days. */
const CLIENT_INVITE_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function sendClientInviteEmail(input: {
  clientEmail: string;
  clientDisplayName: string;
  coachDisplayName: string;
  portalBaseUrl: string;
  userId: string;
}): Promise<{ id?: string }> {
  const token = await createPasswordResetToken(input.userId, CLIENT_INVITE_TOKEN_TTL_MS);
  const setPasswordUrl = recoverPasswordUrlForSite(input.portalBaseUrl, token);
  const coachName = input.coachDisplayName.trim() || "Your coach";
  const greeting = input.clientDisplayName.trim() || "there";

  const result = await sendEmail({
    to: input.clientEmail,
    subject: `${coachName} invited you to YourPT.app`,
    text: [
      `Hi ${greeting},`,
      "",
      `${coachName} has invited you to their coaching app!`,
      "",
      "Click the link below to set your password and sign in:",
      setPasswordUrl,
      "",
      "This link expires in 7 days.",
      "",
      "If you did not expect this invitation, you can ignore this email.",
    ].join("\n"),
  });

  return { id: result.id };
}

export function generateInvitePassword(): string {
  const base = crypto.randomBytes(18).toString("base64url");
  return `${base}A1`;
}

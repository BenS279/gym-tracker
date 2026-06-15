import { query } from "../db.js";
import {
  coachRecoverPasswordUrlForSite,
  recoverPasswordUrlForSite,
} from "../lib/app-url.js";
import { createPasswordResetToken } from "../lib/password-reset-token.js";
import { hashPassword } from "../lib/password.js";
import { normalizeEmail, validatePassword } from "../lib/user-account.js";
import { revokeAllRefreshTokensForUser } from "../lib/refresh-tokens.js";
import { consumePasswordResetToken } from "../lib/password-reset-token.js";
import {
  resolveCoachPortalBaseUrl,
  resolveMemberPortalBaseUrl,
} from "../lib/coach-portal-url.js";
import { sendEmail } from "./email.js";
import { fetchUserIdByEmail } from "./register-user.js";

const GENERIC_FORGOT_MESSAGE =
  "If an account exists for that email, we sent a password reset link.";

export async function requestPasswordReset(emailInput: string): Promise<{ message: string }> {
  const email = normalizeEmail(emailInput);
  if (!email) {
    return { message: GENERIC_FORGOT_MESSAGE };
  }

  const userId = await fetchUserIdByEmail(email);
  if (!userId) {
    return { message: GENERIC_FORGOT_MESSAGE };
  }

  const profile = await query<{ username: string; display_name: string; role: string }>(
    `SELECT username, display_name, role FROM users WHERE id = $1 LIMIT 1`,
    [userId]
  );
  const user = profile.rows[0];
  if (!user) {
    return { message: GENERIC_FORGOT_MESSAGE };
  }

  const token = await createPasswordResetToken(userId);
  let resetUrl: string;
  if (user.role === "coach") {
    const portalBaseUrl = await resolveCoachPortalBaseUrl(userId);
    resetUrl = coachRecoverPasswordUrlForSite(portalBaseUrl, token);
  } else {
    const portalBaseUrl = await resolveMemberPortalBaseUrl(userId);
    resetUrl = recoverPasswordUrlForSite(portalBaseUrl, token);
  }

  await sendEmail({
    to: email,
    subject: "Reset your YourPT.app password",
    text: [
      `Hi ${user.display_name.trim() || user.username},`,
      "",
      "We received a request to reset your password.",
      "",
      `Reset your password (link expires in 1 hour):`,
      resetUrl,
      "",
      "If you did not request this, you can ignore this email.",
    ].join("\n"),
  });

  return { message: GENERIC_FORGOT_MESSAGE };
}

export async function resetPasswordWithToken(
  token: string,
  newPassword: string
): Promise<void> {
  try {
    validatePassword(newPassword);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Invalid password.");
  }

  const consumed = await consumePasswordResetToken(token);
  if (!consumed) {
    throw new Error("This reset link is invalid or has expired.");
  }

  const passwordHash = hashPassword(newPassword);
  await query(
    `UPDATE users
     SET password_hash = $2, must_reset_password = FALSE, updated_at = NOW()
     WHERE id = $1`,
    [consumed.userId, passwordHash]
  );
  await revokeAllRefreshTokensForUser(consumed.userId);
}

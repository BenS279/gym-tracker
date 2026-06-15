import { validateEmail, validateUsername } from "./user-account.js";

export type LoginFailureReason =
  | "missing_username"
  | "missing_password"
  | "invalid_username_format"
  | "user_not_found"
  | "wrong_password"
  | "rate_limited"
  | "account_blocked"
  | "account_unavailable"
  | "admin_required"
  | "portal_coach_wrong_host"
  | "portal_admin_wrong_host"
  | "portal_not_registered";

export type LoginInputValidation =
  | { ok: true; username: string; password: string }
  | { ok: false; status: 400; message: string; reason: LoginFailureReason };

export function publicLoginErrorMessage(reason: LoginFailureReason): string {
  switch (reason) {
    case "missing_username":
      return "Username is required.";
    case "missing_password":
      return "Password is required.";
    case "invalid_username_format":
      return "Enter a valid username or email address.";
    case "user_not_found":
    case "wrong_password":
      return "Username or password is incorrect.";
    case "rate_limited":
      return "Too many login attempts. Try again later.";
    case "account_blocked":
      return "This account is temporarily blocked.";
    case "account_unavailable":
      return "This account is not available.";
    case "admin_required":
      return "Admin access required.";
    case "portal_coach_wrong_host":
      return "This portal is for your clients. Sign in on your coach dashboard instead.";
    case "portal_admin_wrong_host":
      return "Admins sign in on the main admin site — not on a client portal.";
    case "portal_not_registered":
      return "This account is not registered with this coach. Use your coach's portal link.";
    default:
      return "Could not sign in.";
  }
}

export function adminLoginFailureLabel(reason: string | null | undefined): string {
  if (!reason) return "—";
  switch (reason as LoginFailureReason) {
    case "missing_username":
      return "Missing username";
    case "missing_password":
      return "Missing password";
    case "invalid_username_format":
      return "Invalid username format";
    case "user_not_found":
      return "Username not found";
    case "wrong_password":
      return "Wrong password";
    case "rate_limited":
      return "Rate limited";
    case "account_blocked":
      return "Account blocked";
    case "account_unavailable":
      return "Account unavailable";
    case "admin_required":
      return "Not an admin account";
    case "portal_coach_wrong_host":
      return "Coach signed in on client portal";
    case "portal_admin_wrong_host":
      return "Admin signed in on client portal";
    case "portal_not_registered":
      return "Not registered with this coach";
    default:
      return reason.replace(/_/g, " ");
  }
}

export function validateLoginCredentialsInput(
  rawUsername: unknown,
  rawPassword: unknown
): LoginInputValidation {
  const usernameRaw = String(rawUsername ?? "").trim();
  const password = String(rawPassword ?? "");

  if (!usernameRaw) {
    return {
      ok: false,
      status: 400,
      message: "Username is required.",
      reason: "missing_username",
    };
  }

  if (!password.trim()) {
    return {
      ok: false,
      status: 400,
      message: "Password is required.",
      reason: "missing_password",
    };
  }

  const username = usernameRaw.toLowerCase();

  if (username.includes("@")) {
    try {
      validateEmail(username);
    } catch (err) {
      return {
        ok: false,
        status: 400,
        message: err instanceof Error ? err.message : "Enter a valid email address.",
        reason: "invalid_username_format",
      };
    }
    return { ok: true, username, password };
  }

  try {
    validateUsername(username);
  } catch (err) {
    return {
      ok: false,
      status: 400,
      message: err instanceof Error ? err.message : "Enter a valid username.",
      reason: "invalid_username_format",
    };
  }

  return { ok: true, username, password };
}

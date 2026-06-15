/** Public site URL for links in transactional email (no trailing slash). */
export function getAppPublicUrl(): string {
  const raw = (process.env.APP_PUBLIC_URL ?? "http://localhost:8081").trim();
  return raw.replace(/\/$/, "");
}

export function memberRecoverPasswordUrl(token: string): string {
  return `${getAppPublicUrl()}/recover-password?token=${encodeURIComponent(token)}`;
}

/** Password reset / invite link for a specific site origin (e.g. coach client portal). */
export function recoverPasswordUrlForSite(baseUrl: string, token: string): string {
  const base = baseUrl.trim().replace(/\/$/, "");
  return `${base}/recover-password?token=${encodeURIComponent(token)}`;
}

/** Client approves a coach link request from email. */
export function acceptCoachLinkUrlForSite(baseUrl: string, token: string): string {
  const base = baseUrl.trim().replace(/\/$/, "");
  return `${base}/accept-coach-link?token=${encodeURIComponent(token)}`;
}

export function coachRecoverPasswordUrl(token: string): string {
  const base = getAppPublicUrl();
  if (base.includes("localhost")) {
    return `${base.replace(/:\d+$/, ":5175")}/coach/recover-password?token=${encodeURIComponent(token)}`;
  }
  return `${base}/coach/recover-password?token=${encodeURIComponent(token)}`;
}

/** Password reset link on a coach portal host (subdomain or apex). */
export function coachRecoverPasswordUrlForSite(baseUrl: string, token: string): string {
  const base = baseUrl.trim().replace(/\/$/, "");
  const encoded = encodeURIComponent(token);
  if (base.includes("localhost") && !base.includes(".localhost")) {
    return `${base.replace(/:\d+$/, ":5175")}/coach/recover-password?token=${encoded}`;
  }
  return `${base}/coach/recover-password?token=${encoded}`;
}

export function coachBillingSettingsUrl(): string {
  const base = getAppPublicUrl();
  if (base.includes("localhost")) {
    return `${base.replace(/:\d+$/, ":5175")}/coach/settings`;
  }
  return `${base}/coach/settings`;
}

/** Billing settings on a coach portal host (subdomain or apex). */
export function coachBillingSettingsUrlForSite(baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/$/, "");
  if (base.includes("localhost") && !base.includes(".localhost")) {
    return `${base.replace(/:\d+$/, ":5175")}/coach/settings`;
  }
  return `${base}/coach/settings`;
}

/** Public site URL for links in transactional email (no trailing slash). */
export function getAppPublicUrl(): string {
  const raw = (process.env.APP_PUBLIC_URL ?? "http://localhost:8081").trim();
  return raw.replace(/\/$/, "");
}

export function memberRecoverPasswordUrl(token: string): string {
  return `${getAppPublicUrl()}/recover-password?token=${encodeURIComponent(token)}`;
}

export function coachRecoverPasswordUrl(token: string): string {
  const base = getAppPublicUrl();
  if (base.includes("localhost")) {
    return `${base.replace(/:\d+$/, ":5175")}/coach/recover-password?token=${encodeURIComponent(token)}`;
  }
  return `${base}/coach/recover-password?token=${encodeURIComponent(token)}`;
}

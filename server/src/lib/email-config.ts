export type EmailProvider = "console" | "resend";

export interface EmailConfig {
  provider: EmailProvider;
  from: string;
  replyTo: string | null;
  resendApiKey: string | null;
}

function readProvider(): EmailProvider {
  const raw = (process.env.EMAIL_PROVIDER ?? "console").trim().toLowerCase();
  if (raw === "resend") return "resend";
  return "console";
}

export function getEmailConfig(): EmailConfig {
  const provider = readProvider();
  const from = (process.env.EMAIL_FROM ?? "YourPT.app <noreply@yourpt.app>").trim();
  const replyTo = (process.env.EMAIL_REPLY_TO ?? "").trim() || null;
  const resendApiKey = (process.env.RESEND_API_KEY ?? "").trim() || null;
  return { provider, from, replyTo, resendApiKey };
}

export function emailProviderReady(config: EmailConfig = getEmailConfig()): boolean {
  if (config.provider === "console") return true;
  return Boolean(config.resendApiKey && config.from);
}

export function emailProviderDescription(config: EmailConfig = getEmailConfig()): string {
  if (config.provider === "console") {
    return "console (emails logged, not sent)";
  }
  if (!config.resendApiKey) {
    return "resend (missing RESEND_API_KEY)";
  }
  return `resend from ${config.from}`;
}

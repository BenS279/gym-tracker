import {
  emailProviderReady,
  getEmailConfig,
  type EmailConfig,
} from "../lib/email-config.js";

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SendEmailResult {
  provider: EmailConfig["provider"];
  delivered: boolean;
  id?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function textToHtml(text: string): string {
  return `<p>${escapeHtml(text).replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br />")}</p>`;
}

async function sendViaResend(
  config: EmailConfig,
  input: SendEmailInput
): Promise<SendEmailResult> {
  if (!config.resendApiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  const payload: Record<string, string> = {
    from: config.from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html ?? textToHtml(input.text),
  };
  if (config.replyTo) {
    payload.reply_to = config.replyTo;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok) {
    throw new Error(body.message ?? `Email provider error (${res.status}).`);
  }

  return { provider: "resend", delivered: true, id: body.id };
}

async function sendViaConsole(input: SendEmailInput): Promise<SendEmailResult> {
  console.log("[email:console]", {
    to: input.to,
    subject: input.subject,
    text: input.text,
  });
  return { provider: "console", delivered: false };
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const to = input.to.trim();
  const subject = input.subject.trim();
  const text = input.text.trim();
  if (!to || !subject || !text) {
    throw new Error("Email to, subject, and text are required.");
  }

  const config = getEmailConfig();
  if (!emailProviderReady(config)) {
    throw new Error("Email provider is not configured.");
  }

  if (config.provider === "resend") {
    return sendViaResend(config, { ...input, to, subject, text });
  }
  return sendViaConsole({ ...input, to, subject, text });
}

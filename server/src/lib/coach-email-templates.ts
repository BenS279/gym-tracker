import { assertSafePlainText } from "./input-security.js";

export const COACH_EMAIL_TEMPLATE_KEYS = [
  "client_invite",
  "client_link_request",
  "trial_reminder",
  "payment_failed",
  "billing_reminder",
] as const;

export type CoachEmailTemplateKey = (typeof COACH_EMAIL_TEMPLATE_KEYS)[number];

export interface CoachEmailTemplate {
  subject: string;
  body: string;
}

export interface CoachEmailSettings {
  version: 1;
  templates: Partial<Record<CoachEmailTemplateKey, CoachEmailTemplate>>;
}

export const COACH_EMAIL_PLACEHOLDERS: Record<CoachEmailTemplateKey, string[]> = {
  client_invite: ["clientName", "coachName", "actionUrl", "portalUrl", "appName"],
  client_link_request: ["clientName", "coachName", "actionUrl", "portalUrl", "appName"],
  trial_reminder: [
    "coachName",
    "actionUrl",
    "portalUrl",
    "appName",
    "daysLeft",
    "daysLeftPhrase",
    "trialEndsPhrase",
  ],
  payment_failed: ["coachName", "actionUrl", "portalUrl", "appName"],
  billing_reminder: [
    "coachName",
    "actionUrl",
    "portalUrl",
    "appName",
    "customIntro",
    "statusLine",
  ],
};

export const COACH_EMAIL_TEMPLATE_LABELS: Record<
  CoachEmailTemplateKey,
  { label: string; description: string }
> = {
  client_invite: {
    label: "Client invitation",
    description: "Sent when you invite a new client by email.",
  },
  client_link_request: {
    label: "Link existing client",
    description: "Sent when you request to link an existing member to your roster.",
  },
  trial_reminder: {
    label: "Trial ending soon",
    description: "Sent automatically while your subscription trial is ending.",
  },
  payment_failed: {
    label: "Payment failed",
    description: "Sent when a subscription payment fails.",
  },
  billing_reminder: {
    label: "Billing reminder",
    description: "Manual billing reminders from your admin or support team.",
  },
};

const MAX_SUBJECT = 200;
const MAX_BODY = 10_000;

function safeTemplateText(
  raw: unknown,
  maxLen: number,
  fallback: string,
  fieldName: string
): string {
  const text = String(raw ?? "").trim();
  if (!text) return fallback;
  try {
    return assertSafePlainText(text, { maxLength: maxLen, fieldName, allowEmpty: false });
  } catch {
    return fallback;
  }
}

export function defaultCoachEmailTemplates(): Record<CoachEmailTemplateKey, CoachEmailTemplate> {
  return {
    client_invite: {
      subject: "{{coachName}} invited you to {{appName}}",
      body: [
        "Hi {{clientName}},",
        "",
        "{{coachName}} has invited you to their coaching app!",
        "",
        "Click the link below to set your password and sign in:",
        "{{actionUrl}}",
        "",
        "This link expires in 7 days.",
        "",
        "If you did not expect this invitation, you can ignore this email.",
      ].join("\n"),
    },
    client_link_request: {
      subject: "{{coachName}} wants to connect with you on {{appName}}",
      body: [
        "Hi {{clientName}},",
        "",
        "{{coachName}} has requested to add you to their coaching roster on {{appName}}.",
        "",
        "If you agree, open this link to approve the connection:",
        "{{actionUrl}}",
        "",
        "This link expires in 7 days.",
        "",
        "If you do not know this coach, you can ignore this email and nothing will change.",
      ].join("\n"),
    },
    trial_reminder: {
      subject: "{{appName}} — {{daysLeftPhrase}}",
      body: [
        "Hi {{coachName}},",
        "",
        "{{trialEndsPhrase}}",
        "Subscribe to keep your coach portal, client app, and subdomain online.",
        "If your trial ends without a subscription, your portal and linked clients will be paused.",
        "",
        "Subscribe now: {{actionUrl}}",
        "",
        "— {{appName}}",
      ].join("\n"),
    },
    payment_failed: {
      subject: "{{appName}} — payment failed, action required",
      body: [
        "Hi {{coachName}},",
        "",
        "We couldn't process your latest subscription payment.",
        "Your coach portal and linked clients are paused until billing is restored.",
        "Update your payment method or renew your subscription to restore access.",
        "",
        "Renew now: {{actionUrl}}",
        "",
        "— {{appName}}",
      ].join("\n"),
    },
    billing_reminder: {
      subject: "{{appName}} — billing reminder",
      body: [
        "Hi {{coachName}},",
        "",
        "{{customIntro}}",
        "{{statusLine}}",
        "Open the link below to subscribe, update your payment method, or manage billing.",
        "",
        "Manage billing: {{actionUrl}}",
        "",
        "— {{appName}}",
      ].join("\n"),
    },
  };
}

export function defaultCoachEmailSettings(): CoachEmailSettings {
  return {
    version: 1,
    templates: defaultCoachEmailTemplates(),
  };
}

export function sanitizeCoachEmailSettings(raw: unknown): CoachEmailSettings {
  const defaults = defaultCoachEmailTemplates();
  const input =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const templatesRaw =
    input.templates && typeof input.templates === "object" && !Array.isArray(input.templates)
      ? (input.templates as Record<string, unknown>)
      : {};

  const templates: Partial<Record<CoachEmailTemplateKey, CoachEmailTemplate>> = {};
  for (const key of COACH_EMAIL_TEMPLATE_KEYS) {
    const fallback = defaults[key];
    const entry = templatesRaw[key];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    templates[key] = {
      subject: safeTemplateText(row.subject, MAX_SUBJECT, fallback.subject, "Email subject"),
      body: safeTemplateText(row.body, MAX_BODY, fallback.body, "Email body"),
    };
  }

  return { version: 1, templates };
}

export function interpolateEmailTemplate(
  template: string,
  vars: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    const value = vars[key];
    return value !== undefined ? value : match;
  });
}

export function mergeCoachEmailTemplate(
  key: CoachEmailTemplateKey,
  settings: CoachEmailSettings | null | undefined
): CoachEmailTemplate {
  const defaults = defaultCoachEmailTemplates();
  const custom = settings?.templates?.[key];
  return {
    subject: custom?.subject?.trim() || defaults[key].subject,
    body: custom?.body?.trim() || defaults[key].body,
  };
}

export function renderCoachEmailTemplate(
  key: CoachEmailTemplateKey,
  settings: CoachEmailSettings | null | undefined,
  vars: Record<string, string>
): { subject: string; text: string } {
  const template = mergeCoachEmailTemplate(key, settings);
  return {
    subject: interpolateEmailTemplate(template.subject, vars),
    text: interpolateEmailTemplate(template.body, vars),
  };
}

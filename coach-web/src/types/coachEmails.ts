export type CoachEmailTemplateKey =
  | "client_invite"
  | "client_link_request"
  | "trial_reminder"
  | "payment_failed"
  | "billing_reminder";

export interface CoachEmailTemplate {
  subject: string;
  body: string;
}

export interface CoachEmailSettings {
  version: 1;
  templates: Partial<Record<CoachEmailTemplateKey, CoachEmailTemplate>>;
}

export interface CoachEmailTemplateMeta {
  key: CoachEmailTemplateKey;
  label: string;
  description: string;
  placeholders: string[];
  default: CoachEmailTemplate;
  current: CoachEmailTemplate;
}

export interface CoachEmailsPayload {
  settings: CoachEmailSettings;
  defaults: CoachEmailSettings;
  portalUrl: string;
  templates: CoachEmailTemplateMeta[];
}

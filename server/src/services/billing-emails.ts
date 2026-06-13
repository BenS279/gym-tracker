import { query } from "../db.js";
import { coachBillingSettingsUrl } from "../lib/app-url.js";
import {
  formatSubscriptionStatusLine,
  trialCountdownText,
  trialDaysRemaining,
} from "../lib/subscription-display.js";
import { emailProviderReady } from "../lib/email-config.js";
import { sendEmail } from "./email.js";
import {
  getCoachSubscription,
  type CoachSubscriptionRow,
} from "./coach-subscription.js";
import { createUserNotification } from "./user-notifications.js";

type EmailFlags = {
  trial_reminder_7d_sent_at: Date | null;
  trial_reminder_1d_sent_at: Date | null;
  payment_failed_email_sent_at: Date | null;
  past_due_notified_at: Date | null;
};

async function loadEmailFlags(coachId: string): Promise<EmailFlags | null> {
  const res = await query<{
    trial_reminder_7d_sent_at: Date | null;
    trial_reminder_1d_sent_at: Date | null;
    payment_failed_email_sent_at: Date | null;
    past_due_notified_at: Date | null;
  }>(
    `SELECT trial_reminder_7d_sent_at, trial_reminder_1d_sent_at,
            payment_failed_email_sent_at, past_due_notified_at
     FROM coach_subscriptions
     WHERE coach_id = $1
     LIMIT 1`,
    [coachId]
  );
  return res.rows[0] ?? null;
}

async function markEmailFlag(
  coachId: string,
  field:
    | "trial_reminder_7d_sent_at"
    | "trial_reminder_1d_sent_at"
    | "payment_failed_email_sent_at"
    | "past_due_notified_at"
): Promise<void> {
  await query(
    `UPDATE coach_subscriptions SET ${field} = NOW(), updated_at = NOW() WHERE coach_id = $1`,
    [coachId]
  );
}

function billingEmailBody(input: {
  greeting: string;
  paragraphs: string[];
  cta: string;
}): { text: string; html: string } {
  const url = coachBillingSettingsUrl();
  const text = [
    input.greeting,
    "",
    ...input.paragraphs,
    "",
    `${input.cta}: ${url}`,
    "",
    "— YourPT.app",
  ].join("\n");
  const html = [
    `<p>${input.greeting}</p>`,
    ...input.paragraphs.map((p) => `<p>${p}</p>`),
    `<p><a href="${url}">${input.cta}</a></p>`,
    `<p>— YourPT.app</p>`,
  ].join("");
  return { text, html };
}

export async function sendCoachBillingReminderEmail(input: {
  coachId: string;
  email: string;
  displayName: string;
  customIntro?: string;
}): Promise<void> {
  const email = input.email.trim();
  if (!email) {
    throw new Error("Coach has no email address.");
  }

  const sub = (await getCoachSubscription(input.coachId)) ?? null;
  const statusLine = sub
    ? formatSubscriptionStatusLine({
        status: sub.status,
        trialEndsAt: sub.trialEndsAt,
        subscriptionRenewsAt: sub.subscriptionRenewsAt,
        cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      })
    : null;

  const intro =
    input.customIntro?.trim() ||
    "This is a reminder about your YourPT.app coach subscription.";

  const { text, html } = billingEmailBody({
    greeting: `Hi ${input.displayName.trim() || "Coach"},`,
    paragraphs: [
      intro,
      statusLine ? `Current status: ${statusLine.replace(/^Status: /, "")}.` : "",
      "Open the link below to subscribe, update your payment method, or manage billing.",
    ].filter(Boolean),
    cta: "Manage billing",
  });

  await sendEmail({
    to: email,
    subject: "YourPT.app — billing reminder",
    text,
    html,
  });
}

async function sendTrialReminderEmail(input: {
  coachId: string;
  email: string;
  displayName: string;
  daysLeft: number;
  trialEndsAt: string | null;
}): Promise<void> {
  const countdown = trialCountdownText(input.trialEndsAt);
  const subject =
    input.daysLeft <= 1
      ? "YourPT.app — trial ends tomorrow"
      : `YourPT.app — ${input.daysLeft} days left in your trial`;

  const { text, html } = billingEmailBody({
    greeting: `Hi ${input.displayName.trim() || "Coach"},`,
    paragraphs: [
      countdown ?? "Your free trial is ending soon.",
      "Subscribe to keep your coach portal, client app, and subdomain online.",
      "If your trial ends without a subscription, your portal and linked clients will be paused.",
    ],
    cta: "Subscribe now",
  });

  await sendEmail({ to: input.email, subject, text, html });
}

async function sendPaymentFailedEmail(input: {
  coachId: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const { text, html } = billingEmailBody({
    greeting: `Hi ${input.displayName.trim() || "Coach"},`,
    paragraphs: [
      "We couldn't process your latest subscription payment.",
      "Your coach portal and linked clients are paused until billing is restored.",
      "Update your payment method or renew your subscription to restore access.",
    ],
    cta: "Renew now",
  });

  await sendEmail({
    to: input.email,
    subject: "YourPT.app — payment failed, action required",
    text,
    html,
  });
}

export async function notifyCoachPastDueInApp(coachId: string): Promise<void> {
  await createUserNotification({
    userId: coachId,
    type: "billing",
    title: "Subscription payment overdue",
    body: "Your coach portal is paused until you renew. Open billing settings to restore access.",
    linkPath: "/coach/settings",
  });
}

/** Fire-and-forget automated trial / payment-failed emails (deduped in DB). */
export function scheduleAutomatedBillingEmails(input: {
  coachId: string;
  email: string | null;
  displayName: string;
  subscription: CoachSubscriptionRow;
}): void {
  if (!emailProviderReady() || !input.email?.trim()) return;

  void (async () => {
    try {
      const flags = await loadEmailFlags(input.coachId);
      if (!flags) return;

      const sub = input.subscription;
      const days = trialDaysRemaining(sub.trialEndsAt);

      if (sub.status === "trialing" && sub.billingEnabled && days !== null) {
        if (days <= 7 && days > 1 && !flags.trial_reminder_7d_sent_at) {
          await sendTrialReminderEmail({
            coachId: input.coachId,
            email: input.email!,
            displayName: input.displayName,
            daysLeft: days,
            trialEndsAt: sub.trialEndsAt,
          });
          await markEmailFlag(input.coachId, "trial_reminder_7d_sent_at");
        }
        if (days <= 1 && !flags.trial_reminder_1d_sent_at) {
          await sendTrialReminderEmail({
            coachId: input.coachId,
            email: input.email!,
            displayName: input.displayName,
            daysLeft: Math.max(days, 1),
            trialEndsAt: sub.trialEndsAt,
          });
          await markEmailFlag(input.coachId, "trial_reminder_1d_sent_at");
        }
      }

      if (sub.status === "past_due" && !flags.payment_failed_email_sent_at) {
        await sendPaymentFailedEmail({
          coachId: input.coachId,
          email: input.email!,
          displayName: input.displayName,
        });
        await markEmailFlag(input.coachId, "payment_failed_email_sent_at");
      }
    } catch (err) {
      console.warn(
        "Automated billing email failed:",
        err instanceof Error ? err.message : err
      );
    }
  })();
}

export async function handleCoachPastDueNotification(input: {
  coachId: string;
  previousStatus: string;
  nextStatus: string;
}): Promise<void> {
  if (input.previousStatus === "past_due" || input.nextStatus !== "past_due") {
    return;
  }

  const flags = await loadEmailFlags(input.coachId);
  if (!flags || flags.past_due_notified_at) return;

  await notifyCoachPastDueInApp(input.coachId);
  await markEmailFlag(input.coachId, "past_due_notified_at");
}

export async function clearPaymentFailedEmailFlag(coachId: string): Promise<void> {
  await query(
    `UPDATE coach_subscriptions
     SET payment_failed_email_sent_at = NULL,
         past_due_notified_at = NULL,
         updated_at = NOW()
     WHERE coach_id = $1`,
    [coachId]
  );
}

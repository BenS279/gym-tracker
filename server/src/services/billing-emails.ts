import { query } from "../db.js";
import { coachBillingSettingsUrlForSite } from "../lib/app-url.js";
import {
  formatSubscriptionStatusLine,
  trialCountdownText,
  trialDaysRemaining,
} from "../lib/subscription-display.js";
import { emailProviderReady } from "../lib/email-config.js";
import { resolveCoachPortalBaseUrl } from "../lib/coach-portal-url.js";
import { sendEmail } from "./email.js";
import { renderCoachAutomatedEmail } from "./coach-email-settings.js";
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
    "This is a reminder about your coach subscription.";

  const portalBaseUrl = await resolveCoachPortalBaseUrl(input.coachId);
  const actionUrl = coachBillingSettingsUrlForSite(portalBaseUrl);
  const rendered = await renderCoachAutomatedEmail(input.coachId, "billing_reminder", {
    coachName: input.displayName.trim() || "Coach",
    actionUrl,
    customIntro: intro,
    statusLine: statusLine
      ? `Current status: ${statusLine.replace(/^Status: /, "")}.`
      : "",
  });

  await sendEmail({
    to: email,
    subject: rendered.subject,
    text: rendered.text,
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
  const portalBaseUrl = await resolveCoachPortalBaseUrl(input.coachId);
  const actionUrl = coachBillingSettingsUrlForSite(portalBaseUrl);
  const daysLeftPhrase =
    input.daysLeft <= 1 ? "trial ends tomorrow" : `${input.daysLeft} days left in your trial`;

  const rendered = await renderCoachAutomatedEmail(input.coachId, "trial_reminder", {
    coachName: input.displayName.trim() || "Coach",
    actionUrl,
    daysLeft: String(input.daysLeft),
    daysLeftPhrase,
    trialEndsPhrase: countdown ?? "Your free trial is ending soon.",
  });

  await sendEmail({
    to: input.email,
    subject: rendered.subject,
    text: rendered.text,
  });
}

async function sendPaymentFailedEmail(input: {
  coachId: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const portalBaseUrl = await resolveCoachPortalBaseUrl(input.coachId);
  const actionUrl = coachBillingSettingsUrlForSite(portalBaseUrl);
  const rendered = await renderCoachAutomatedEmail(input.coachId, "payment_failed", {
    coachName: input.displayName.trim() || "Coach",
    actionUrl,
  });

  await sendEmail({
    to: input.email,
    subject: rendered.subject,
    text: rendered.text,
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

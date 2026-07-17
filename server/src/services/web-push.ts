import webpush from "web-push";
import { query } from "../db.js";
import { webPushSubscriptionsTableExists } from "../lib/db-schema.js";

const publicKey = process.env.WEB_PUSH_VAPID_PUBLIC_KEY?.trim() ?? "";
const privateKey = process.env.WEB_PUSH_VAPID_PRIVATE_KEY?.trim() ?? "";
const subject = process.env.WEB_PUSH_VAPID_SUBJECT?.trim() || "mailto:support@yourpt.app";

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export function getWebPushPublicKey(): string | null {
  return publicKey || null;
}

export function isWebPushConfigured(): boolean {
  return Boolean(publicKey && privateKey);
}

export async function saveWebPushSubscription(
  userId: string,
  input: {
    endpoint: string;
    keys: { p256dh?: string; auth?: string };
    userAgent?: string | null;
  }
): Promise<void> {
  if (!(await webPushSubscriptionsTableExists())) return;

  const endpoint = String(input.endpoint ?? "").trim();
  const p256dh = String(input.keys?.p256dh ?? "").trim();
  const auth = String(input.keys?.auth ?? "").trim();
  if (!endpoint || !p256dh || !auth) return;

  await query(
    `INSERT INTO web_push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (user_id, endpoint)
     DO UPDATE SET p256dh = EXCLUDED.p256dh,
                   auth = EXCLUDED.auth,
                   user_agent = EXCLUDED.user_agent,
                   updated_at = NOW()`,
    [userId, endpoint, p256dh, auth, input.userAgent?.trim() || null]
  );
}

export async function removeWebPushSubscription(
  userId: string,
  endpoint: string
): Promise<void> {
  if (!(await webPushSubscriptionsTableExists())) return;
  await query(
    `DELETE FROM web_push_subscriptions WHERE user_id = $1 AND endpoint = $2`,
    [userId, endpoint]
  );
}

export async function sendWebPushToUser(
  userId: string,
  payload: { title: string; body: string; url?: string; tag?: string }
): Promise<void> {
  if (!ensureVapidConfigured() || !(await webPushSubscriptionsTableExists())) return;

  const res = await query<{
    endpoint: string;
    p256dh: string;
    auth: string;
  }>(
    `SELECT endpoint, p256dh, auth
     FROM web_push_subscriptions
     WHERE user_id = $1`,
    [userId]
  );

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? "/notifications",
    tag: payload.tag,
  });

  await Promise.all(
    res.rows.map(async (row) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: row.endpoint,
            keys: { p256dh: row.p256dh, auth: row.auth },
          },
          body
        );
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await query(`DELETE FROM web_push_subscriptions WHERE user_id = $1 AND endpoint = $2`, [
            userId,
            row.endpoint,
          ]);
        } else {
          console.error("web push send failed:", err);
        }
      }
    })
  );
}

export function sendWebPushToUserFireAndForget(
  userId: string,
  payload: { title: string; body: string; url?: string; tag?: string }
): void {
  void sendWebPushToUser(userId, payload).catch((err) => {
    console.error("web push batch failed:", err);
  });
}

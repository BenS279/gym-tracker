import { Platform } from "react-native";
import { apiFetch } from "../api/client";

export type WebPushPermission = NotificationPermission | "unsupported";

export interface WebPushStatus {
  supported: boolean;
  standalone: boolean;
  permission: WebPushPermission;
  subscribed: boolean;
}

function isBrowser(): boolean {
  return Platform.OS === "web" && typeof window !== "undefined";
}

export function isStandalonePwa(): boolean {
  if (!isBrowser()) return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isWebPushSupported(): boolean {
  if (!isBrowser()) return false;
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function getWebPushStatus(): WebPushStatus {
  if (!isWebPushSupported()) {
    return {
      supported: false,
      standalone: isStandalonePwa(),
      permission: "unsupported",
      subscribed: false,
    };
  }
  return {
    supported: true,
    standalone: isStandalonePwa(),
    permission: Notification.permission,
    subscribed: localStorage.getItem("yourpt.webPushSubscribed") === "1",
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function subscriptionPayload(subscription: PushSubscription) {
  const json = subscription.toJSON();
  return {
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys?.p256dh,
      auth: json.keys?.auth,
    },
  };
}

export async function ensureServiceWorkerRegistered(): Promise<ServiceWorkerRegistration | null> {
  if (!isWebPushSupported()) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration("/");
    if (existing) return existing;
    return await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  } catch {
    return null;
  }
}

export function subscribeServiceWorkerMessages(onMessage: () => void): () => void {
  if (!isBrowser() || !("serviceWorker" in navigator)) {
    return () => undefined;
  }

  const handler = (event: MessageEvent) => {
    const data = event.data as { type?: string } | undefined;
    if (
      data?.type === "push-notification-received" ||
      data?.type === "notification-opened"
    ) {
      onMessage();
    }
  };

  navigator.serviceWorker.addEventListener("message", handler);
  return () => navigator.serviceWorker.removeEventListener("message", handler);
}

export async function registerWebPush(
  options?: { requestPermission?: boolean }
): Promise<"granted" | "denied" | "unsupported" | "skipped"> {
  if (!isWebPushSupported()) return "unsupported";

  const registration = await ensureServiceWorkerRegistered();
  if (!registration) return "unsupported";

  await navigator.serviceWorker.ready;

  let publicKey: string;
  try {
    const data = await apiFetch<{ publicKey: string | null; configured: boolean }>(
      "/push.php/vapid-public-key"
    );
    if (!data.configured || !data.publicKey) return "skipped";
    publicKey = data.publicKey;
  } catch {
    return "skipped";
  }

  const existing = await registration.pushManager.getSubscription();
  if (existing && Notification.permission === "granted") {
    try {
      await apiFetch("/push.php/subscribe", {
        method: "POST",
        body: subscriptionPayload(existing),
      });
      localStorage.setItem("yourpt.webPushSubscribed", "1");
      return "granted";
    } catch {
      /* fall through to re-subscribe */
    }
  }

  const shouldRequest =
    options?.requestPermission === true ||
    (Notification.permission === "default" && isStandalonePwa());

  if (Notification.permission === "default") {
    if (!shouldRequest) return "skipped";
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      localStorage.removeItem("yourpt.webPushSubscribed");
      return "denied";
    }
  } else if (Notification.permission !== "granted") {
    localStorage.removeItem("yourpt.webPushSubscribed");
    return "denied";
  }

  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  });

  await apiFetch("/push.php/subscribe", {
    method: "POST",
    body: subscriptionPayload(subscription),
  });
  localStorage.setItem("yourpt.webPushSubscribed", "1");
  return "granted";
}

export async function unregisterWebPush(): Promise<void> {
  if (!isWebPushSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    try {
      await apiFetch("/push.php/subscribe", {
        method: "DELETE",
        body: { endpoint: subscription.endpoint },
      });
    } catch {
      /* ignore */
    }
    await subscription.unsubscribe();
  }
  localStorage.removeItem("yourpt.webPushSubscribed");
}

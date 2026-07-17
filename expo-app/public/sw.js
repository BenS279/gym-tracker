/* Service worker for PWA push notifications (iOS home-screen + Android/desktop). */

self.addEventListener("push", (event) => {
  let payload = { title: "YourPT.app", body: "", url: "/" };
  try {
    payload = { ...payload, ...event.data?.json() };
  } catch {
    /* ignore malformed payload */
  }

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(payload.title || "YourPT.app", {
        body: payload.body || "",
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        tag: payload.tag || "yourpt-notification",
        renotify: true,
        vibrate: [200, 100, 200],
        data: { url: payload.url || "/" },
      });

      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of clients) {
        client.postMessage({ type: "push-notification-received" });
      }
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of clients) {
        if ("focus" in client) {
          await client.focus();
          client.postMessage({ type: "notification-opened", url: targetUrl });
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});

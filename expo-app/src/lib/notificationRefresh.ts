type NotificationRefreshListener = () => void;

const listeners = new Set<NotificationRefreshListener>();

export function subscribeNotificationRefresh(listener: NotificationRefreshListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyNotificationRefresh(): void {
  listeners.forEach((listener) => listener());
}

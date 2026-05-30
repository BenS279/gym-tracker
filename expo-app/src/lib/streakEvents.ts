/** Notify home (and other screens) to reload streak after a check-in save. */
type Listener = () => void;

const listeners = new Set<Listener>();

export function onStreakShouldRefresh(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyStreakShouldRefresh(): void {
  listeners.forEach((listener) => listener());
}

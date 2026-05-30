/** Notify screens to reload user-scoped data after login or logout. */
type Listener = () => void;

const listeners = new Set<Listener>();

export function onAuthSessionChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyAuthSessionChanged(): void {
  listeners.forEach((listener) => listener());
}

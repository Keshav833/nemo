// Tiny pub/sub "data version" — bump it after any write that should refresh
// dashboards/lists (e.g. confirming a bank statement). Screens subscribe via
// useDataVersionReload() instead of prop-drilling refresh callbacks.
import { useEffect, useRef } from 'react';

let listeners = new Set<() => void>();

export function bumpDataVersion(): void {
  listeners.forEach((l) => l());
}

export function subscribeDataVersion(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Re-run `reload` whenever the data version changes. `reload` is kept in a ref
// so callers don't need a stable callback identity.
export function useDataVersionReload(reload: () => void): void {
  const ref = useRef(reload);
  useEffect(() => {
    ref.current = reload;
  });
  useEffect(() => subscribeDataVersion(() => ref.current()), []);
}

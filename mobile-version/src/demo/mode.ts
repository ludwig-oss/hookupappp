/**
 * Demo Mode is on by default while developing, including Expo Go.
 * Production builds leave it off. Nothing here is written to disk.
 */

type Listener = () => void;

const listeners = new Set<Listener>();

let enabled = typeof __DEV__ !== 'undefined' && __DEV__;

export function isDemoMode(): boolean {
  return enabled;
}

export function setDemoMode(next: boolean): void {
  if (enabled === next) return;
  enabled = next;
  listeners.forEach((listener) => listener());
}

export function subscribeDemoMode(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

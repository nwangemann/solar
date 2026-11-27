/**
 * Which view is showing: the figure on its world, or the system view. M toggles it, Escape
 * leaves the system view, and the button in the corner does both. A tiny external store, read
 * with `useSyncExternalStore`.
 */
export type View = 'world' | 'system';

let view: View = 'world';
/** The moment the system view shows, taken when it opens. */
let shownAt = new Date();
const listeners = new Set<() => void>();

export function currentView(): View {
  return view;
}

export function setView(next: View): void {
  if (next === view) return;
  view = next;
  if (next === 'system') shownAt = new Date();
  for (const l of listeners) l();
}

export function toggleView(): void {
  setView(view === 'world' ? 'system' : 'world');
}

export function subscribeView(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** The date the system view's positions are for. */
export function systemDate(): Date {
  return shownAt;
}

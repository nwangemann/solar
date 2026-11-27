/**
 * One short note at a time from the scene to the interface ("On the Moon you jump 6.1× as
 * high…"). A plain external store, read with `useSyncExternalStore`: the scene can post from
 * per-frame code without React state, and only the note's own element re-renders.
 */
export interface Notice {
  id: number;
  text: string;
}

let current: Notice | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function showNotice(text: string): void {
  current = { id: nextId++, text };
  emit();
}

/** Clears the note if it is still the one with this id (a newer note stays). */
export function clearNotice(id: number): void {
  if (current?.id !== id) return;
  current = null;
  emit();
}

export function getNotice(): Notice | null {
  return current;
}

export function subscribeNotice(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

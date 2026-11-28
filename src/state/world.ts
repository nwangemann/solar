import { worldFromHash, worldLink, type WorldId } from '../core/worlds.ts';

/**
 * The world the figure is on, and the one it was on before (for comparisons). A deep link
 * opens any world (`#/mars`, `#/Mars`, `#/499`); without one the figure starts on Earth. The
 * address follows the world: travel adds a history entry, so Back returns to the last world,
 * and a link in another spelling is rewritten to the canonical `#/mars`. A tiny external
 * store, read with `useSyncExternalStore`.
 */
export const DEFAULT_WORLD: WorldId = 'earth';

let world: WorldId = DEFAULT_WORLD;
let previous: WorldId | null = null;
let started = false;
const listeners = new Set<() => void>();
const linkListeners = new Set<() => void>();

/** Rewrites the address to the canonical link without a new history entry. */
function canonicalise() {
  const link = worldLink(world);
  if (window.location.hash !== link) {
    window.history.replaceState(window.history.state, '', link);
  }
}

function onHashChange() {
  const next = worldFromHash(window.location.hash);
  if (next && next !== world) {
    previous = world;
    world = next;
    for (const l of listeners) l();
  }
  canonicalise();
  if (next) for (const l of linkListeners) l();
}

function start() {
  if (started) return;
  started = true;
  world = worldFromHash(window.location.hash) ?? DEFAULT_WORLD;
  canonicalise();
  window.addEventListener('hashchange', onHashChange);
}

export function currentWorld(): WorldId {
  start();
  return world;
}

/** The world the figure was on before this one, if it has moved since the page opened. */
export function previousWorld(): WorldId | null {
  return previous;
}

/** Moves the figure to `next` and points the address at it, as a new history entry. */
export function setWorld(next: WorldId): void {
  start();
  if (next === world) return;
  previous = world;
  world = next;
  window.history.pushState(window.history.state, '', worldLink(next));
  for (const l of listeners) l();
}

export function subscribeWorld(onChange: () => void): () => void {
  start();
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/**
 * Called when the address names a world from outside the app: Back, Forward, a followed link or
 * an edited address (travel's own `pushState` never fires it). Travel uses it to call off a trip
 * and show that world.
 */
export function subscribeLink(onLink: () => void): () => void {
  start();
  linkListeners.add(onLink);
  return () => linkListeners.delete(onLink);
}

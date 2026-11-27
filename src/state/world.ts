import { worldFromHash, type WorldId } from '../core/worlds.ts';

/**
 * The world the figure is on, read from the address (`#/mars`) so any world can be opened
 * directly. The Moon until travel and Earth's spawn arrive; travel will write the hash too.
 */
export const DEFAULT_WORLD: WorldId = 'moon';

export function currentWorld(): WorldId {
  return worldFromHash(window.location.hash) ?? DEFAULT_WORLD;
}

export function subscribeWorld(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

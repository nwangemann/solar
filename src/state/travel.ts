import { bodyById, type BodyId } from '../core/bodies/index.ts';
import { isWorldId, nameInSentence, type WorldId } from '../core/worlds.ts';
import { prefersReducedMotion } from './motion.ts';
import { showNotice } from './notice.ts';
import { setView } from './view.ts';
import { currentWorld, setWorld, subscribeLink } from './world.ts';

/**
 * A trip between worlds (ADR 9). Picking a world in the system view starts one; the system view
 * flies the figure along its arc and calls `arrive` at the end; the new world then drops the
 * figure onto its surface. With reduced motion the figure is on the new world at once. A tiny
 * external store, read with `useSyncExternalStore`.
 */
export interface Trip {
  id: number;
  from: WorldId;
  to: WorldId;
}

let trip: Trip | null = null;
let nextId = 1;
/** The world whose next mount drops the figure in from above. */
let dropOnto: BodyId | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function currentTrip(): Trip | null {
  return trip;
}

export function subscribeTrip(onChange: () => void): () => void {
  followLinks();
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** The note for the Sun, which has no ground: why the trip stops at the system view. */
export function sunNotice(): string {
  const t = bodyById('sun')?.meanTemperatureC;
  const heat = t
    ? `, and its visible surface is about ${(Math.round(t / 100) * 100).toLocaleString('en-GB')} °C (NASA)`
    : '';
  return `No landing on the Sun: it is a ball of hot gas with nothing to stand on${heat}.`;
}

/**
 * Picks a body in the system view: a world starts a trip there (or, if the figure is already
 * on it, returns to it); the Sun says why it can't be landed on. Ignored mid-trip.
 */
export function pickWorld(id: BodyId): void {
  if (trip) return;
  if (!isWorldId(id)) {
    if (id === 'sun') showNotice(sunNotice());
    return;
  }
  const here = currentWorld();
  if (id === here) {
    setView('world');
    return;
  }
  if (prefersReducedMotion()) {
    land(id, false);
    return;
  }
  trip = { id: nextId++, from: here, to: id };
  emit();
}

/** Ends the trip with this id: the figure lands on its world. */
export function arrive(tripId: number): void {
  if (trip?.id !== tripId) return;
  land(trip.to, true);
}

function land(to: WorldId, drop: boolean) {
  trip = null;
  dropOnto = drop ? to : null;
  setWorld(to);
  setView('world');
  emit();
  showNotice(`You landed on ${nameInSentence(to)}.`);
}

/** True once if the figure should drop onto `id` as it appears (the end of a trip). */
export function takeDrop(id: BodyId): boolean {
  if (dropOnto !== id) return false;
  dropOnto = null;
  return true;
}

/**
 * Back, Forward or a link to a world shows that world at once: a trip in flight is called off
 * (so it can't land elsewhere and push a new entry over the visitor's Back) and the system view
 * closes. Registered on first use of the travel store.
 */
let linked = false;
function followLinks() {
  if (linked || typeof window === 'undefined') return;
  linked = true;
  subscribeLink(leaveSystem);
}

/** Leaves the system view, calling off a trip in flight: the figure stays where it was. */
export function leaveSystem(): void {
  if (trip) {
    trip = null;
    emit();
  }
  setView('world');
}

/**
 * Travels to a body chosen outside the system view (the explorer): the system view opens so
 * the trip is seen, then the pick goes as if the body had been clicked there. With reduced
 * motion, or to the world the figure is on, it goes straight to that world; the Sun only says
 * why there is no landing.
 */
export function travelTo(id: BodyId): void {
  if (trip) return;
  if (isWorldId(id) && id !== currentWorld() && !prefersReducedMotion()) setView('system');
  pickWorld(id);
}

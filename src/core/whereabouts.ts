import type { SurfaceState, Vec3 } from './sphere.ts';

/**
 * Where the figure is on its world, in words, for the screen-reader status line: "On Mars, near
 * the equator, facing north". The walking frame has no fixed north (ADR 4), so north comes from
 * the world's spin axis: each world's map has its north pole on the world's +y axis
 * (`core/worlds.ts`), so latitude is the angle of `up` above the equator and the local north is
 * +y projected onto the tangent plane. Pure and allocation-free apart from the returned string.
 */

/** The world's spin axis, toward its north pole, in the world's own frame. */
export const SPIN_AXIS: Readonly<Vec3> = { x: 0, y: 1, z: 0 };

/** Latitude bands, degrees from the equator: upper bound and the phrase for it. */
const BANDS = [
  { below: 15, north: 'near the equator', south: 'near the equator' },
  { below: 60, north: 'in the northern mid-latitudes', south: 'in the southern mid-latitudes' },
  { below: 80, north: 'in the far north', south: 'in the far south' },
  { below: Infinity, north: 'near the north pole', south: 'near the south pole' },
] as const;

const COMPASS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
] as const;

export type Compass = (typeof COMPASS)[number];

/** Closer to a pole than this, degrees, every direction is south (or north): facing is left out. */
const POLE_DEG = 89;

/** Latitude of a unit `up`, degrees, north positive. */
export function latitudeOf(up: Readonly<Vec3>): number {
  const s = up.x * SPIN_AXIS.x + up.y * SPIN_AXIS.y + up.z * SPIN_AXIS.z;
  return (Math.asin(Math.max(-1, Math.min(1, s))) * 180) / Math.PI;
}

/** The band phrase for a latitude: "near the equator", "in the far south" and so on. */
export function regionOf(latDeg: number): string {
  const band = BANDS.find((b) => Math.abs(latDeg) < b.below) ?? BANDS[BANDS.length - 1]!;
  return latDeg >= 0 ? band.north : band.south;
}

/**
 * Bearing of the figure's facing, degrees clockwise from north (0–360), or null at a pole. The
 * figure faces local +z turned by `heading` about `up` (as `SphereWalker` draws it): forward is
 * `sin(heading)·frameX + cos(heading)·frameZ`.
 */
export function bearingOf(surface: Readonly<SurfaceState>, heading: number): number | null {
  const { up, frameX: fx, frameZ: fz } = surface;
  if (Math.abs(latitudeOf(up)) > POLE_DEG) return null;
  const sh = Math.sin(heading);
  const ch = Math.cos(heading);
  const fwdX = sh * fx.x + ch * fz.x;
  const fwdY = sh * fx.y + ch * fz.y;
  const fwdZ = sh * fx.z + ch * fz.z;
  // Local north: the spin axis less its part along up. East = north × up.
  const d = SPIN_AXIS.x * up.x + SPIN_AXIS.y * up.y + SPIN_AXIS.z * up.z;
  const nX = SPIN_AXIS.x - up.x * d;
  const nY = SPIN_AXIS.y - up.y * d;
  const nZ = SPIN_AXIS.z - up.z * d;
  const eX = nY * up.z - nZ * up.y;
  const eY = nZ * up.x - nX * up.z;
  const eZ = nX * up.y - nY * up.x;
  const north = fwdX * nX + fwdY * nY + fwdZ * nZ;
  const east = fwdX * eX + fwdY * eY + fwdZ * eZ;
  const deg = (Math.atan2(east, north) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/** The nearest of eight compass points to a bearing. */
export function compassOf(bearingDeg: number): Compass {
  return COMPASS[Math.round(bearingDeg / 45) % 8]!;
}

/**
 * The status line: "On Mars, near the equator, facing north". `where` is the world's name as
 * it reads in a sentence, capitalised ("On the Moon"). Facing is left out at a pole.
 */
export function whereabouts(
  where: string,
  surface: Readonly<SurfaceState>,
  heading: number,
): string {
  const region = regionOf(latitudeOf(surface.up));
  const bearing = bearingOf(surface, heading);
  const facing = bearing === null ? '' : `, facing ${compassOf(bearing)}`;
  return `On ${where}, ${region}${facing}`;
}

/**
 * Holds the status line back until it settles, so turning on the spot or walking along a band's
 * edge doesn't make a screen reader read every step: a new text shows once it has held for
 * `holdS`, the first one at once. The probe checks every `everyS` only, so the words are not
 * built every frame.
 */
export interface Settle {
  shown: string;
  pending: string;
  since: number;
  nextCheck: number;
}

export function createSettle(): Settle {
  return { shown: '', pending: '', since: 0, nextCheck: 0 };
}

/** True once every `everyS` seconds of `now`. */
export function checkDue(s: Settle, now: number, everyS: number): boolean {
  if (now < s.nextCheck) return false;
  s.nextCheck = now + everyS;
  return true;
}

/** The text to show now, or null to leave the line as it is. */
export function settle(s: Settle, text: string, now: number, holdS: number): string | null {
  if (text !== s.pending) {
    s.pending = text;
    s.since = now;
  }
  if (text === s.shown) return null;
  if (s.shown !== '' && now - s.since < holdS) return null;
  s.shown = text;
  return text;
}

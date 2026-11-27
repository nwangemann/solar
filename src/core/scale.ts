import type { Vec3 } from './sphere.ts';

/**
 * The system view's scale (ADR 8). Nothing in it is to scale, and the UI says so:
 *
 * - Distances from the Sun are compressed logarithmically, `DISTANCE · log2(1 + au / KNEE)`, so
 *   Mercury and Neptune fit one screen and the order outward is kept. Directions are true.
 * - Sizes grow with the cube root of the true radius, so Jupiter still looks bigger than Earth
 *   and the Sun bigger than both, but no world is a dot.
 * - The Moon sits a fixed distance from Earth in its true direction.
 */
export const SCALE = {
  /** Scene units per doubling of (1 + au / knee). */
  distance: 12,
  /** Below about this distance, AU, the compression is nearly linear. */
  kneeAu: 0.25,
  /** Scene radius of a body of 1 km radius; Earth comes out at about 1. */
  sizePerCubeRootKm: 1 / 18.5,
  /** Scene distance of the Moon from Earth's centre. */
  moonDistance: 1.8,
} as const;

/** Compressed distance from the Sun, scene units, for a true distance in AU. */
export function compressDistance(au: number): number {
  return SCALE.distance * Math.log2(1 + au / SCALE.kneeAu);
}

/** The true distance in AU that `compressDistance` maps to `d` (its inverse). */
export function expandDistance(d: number): number {
  return SCALE.kneeAu * (2 ** (d / SCALE.distance) - 1);
}

/** Scene radius for a true radius in km. */
export function systemRadius(radiusKm: number): number {
  return SCALE.sizePerCubeRootKm * Math.cbrt(radiusKm);
}

/** Writes the compressed position of a true heliocentric position (AU) into `out`. */
export function compressPosition(au: Vec3, out: Vec3): Vec3 {
  const r = Math.hypot(au.x, au.y, au.z);
  const k = r > 0 ? compressDistance(r) / r : 0;
  out.x = au.x * k;
  out.y = au.y * k;
  out.z = au.z * k;
  return out;
}

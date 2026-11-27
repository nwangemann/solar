import type { Vec3 } from './sphere.ts';

/**
 * Travel between worlds (ADR 9): in the system view the figure flies a raised arc from the
 * world it is on to the one picked, then drops onto the new world's surface under that world's
 * real gravity. Pure and allocation-free per frame.
 */

export const TRAVEL = {
  /** Shortest and longest flight, s; far trips take longer. */
  minSeconds: 1.4,
  maxSeconds: 3.2,
  /** Extra flight time per scene unit flown, s. */
  secondsPerUnit: 0.025,
  /** The arc's peak above the straight line: this fraction of the distance, plus `minLift`. */
  liftPerUnit: 0.3,
  minLift: 1.2,
  /** The landing drop starts this high above the ground, world units (2 m per unit: 5 m). */
  dropHeight: 2.5,
  /** The drop never lasts longer than this, s: on Pluto the figure is thrown down a little. */
  maxDropSeconds: 1.4,
} as const;

/** A quadratic Bézier from one body to another, bowed up out of the ecliptic (+y). */
export interface Arc {
  from: Vec3;
  control: Vec3;
  to: Vec3;
  /** Straight-line distance, scene units. */
  distance: number;
  /** Flight time, s. */
  seconds: number;
}

/** Flight time for a trip of `distance` scene units, s. */
export function travelSeconds(distance: number, t = TRAVEL): number {
  return Math.min(t.maxSeconds, Math.max(t.minSeconds, t.minSeconds + distance * t.secondsPerUnit));
}

/**
 * The arc from `from` to `to`. Its peak sits `lift` above the midpoint, so the figure clears
 * the Sun even when the two worlds are on opposite sides of it.
 */
export function createArc(from: Vec3, to: Vec3, t = TRAVEL): Arc {
  const distance = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  const lift = t.minLift + distance * t.liftPerUnit;
  // A quadratic Bézier peaks halfway to its control point: lift it twice as high.
  return {
    from: { ...from },
    to: { ...to },
    control: {
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2 + 2 * lift,
      z: (from.z + to.z) / 2,
    },
    distance,
    seconds: travelSeconds(distance, t),
  };
}

/** Smooth start and stop, 0–1 → 0–1. */
export function easeInOut(u: number): number {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}

/** The point at parameter `u` (0–1) along the arc, into `out`. */
export function arcPoint(a: Arc, u: number, out: Vec3): Vec3 {
  const s = 1 - u;
  const k0 = s * s;
  const k1 = 2 * s * u;
  const k2 = u * u;
  out.x = k0 * a.from.x + k1 * a.control.x + k2 * a.to.x;
  out.y = k0 * a.from.y + k1 * a.control.y + k2 * a.to.y;
  out.z = k0 * a.from.z + k1 * a.control.z + k2 * a.to.z;
  return out;
}

/** The arc's direction of travel at `u` (not normalised), into `out`. */
export function arcTangent(a: Arc, u: number, out: Vec3): Vec3 {
  const s = 1 - u;
  out.x = 2 * s * (a.control.x - a.from.x) + 2 * u * (a.to.x - a.control.x);
  out.y = 2 * s * (a.control.y - a.from.y) + 2 * u * (a.to.y - a.control.y);
  out.z = 2 * s * (a.control.z - a.from.z) + 2 * u * (a.to.z - a.control.z);
  return out;
}

/** Points along the arc, for drawing its trail: `samples` + 1 xyz triples. */
export function arcPoints(a: Arc, samples: number): Float32Array {
  const out = new Float32Array((samples + 1) * 3);
  const p = { x: 0, y: 0, z: 0 };
  for (let i = 0; i <= samples; i++) {
    arcPoint(a, i / samples, p);
    out[i * 3] = p.x;
    out[i * 3 + 1] = p.y;
    out[i * 3 + 2] = p.z;
  }
  return out;
}

/**
 * The downward speed (world units/s, negative) at which the landing drop starts, so that
 * falling `height` units under `gravity` m/s² takes at most `maxSeconds`. Where free fall is
 * already quicker (Earth, Jupiter) it starts at rest, so the landing feels the world's real pull.
 */
export function dropVelocity(
  gravity: number,
  metresPerUnit: number,
  height = TRAVEL.dropHeight,
  maxSeconds = TRAVEL.maxDropSeconds,
): number {
  const g = gravity / metresPerUnit;
  const free = Math.sqrt((2 * height) / g);
  if (free <= maxSeconds) return 0;
  // height = v·t + g·t²/2 with t = maxSeconds, solved for the (downward) speed v.
  return -(height - 0.5 * g * maxSeconds * maxSeconds) / maxSeconds;
}

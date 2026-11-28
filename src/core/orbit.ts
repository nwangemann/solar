import type { Vec3 } from './sphere.ts';

/**
 * The system view's orbit camera as plain state: it circles a target at a yaw (about +y),
 * a pitch (above the ecliptic) and a distance, each easing toward a goal that drags, keys and
 * the wheel move. Pitch and distance stay within limits, so the view never flips or dives
 * into the Sun.
 */
export interface OrbitLimits {
  minPitch: number;
  maxPitch: number;
  minDistance: number;
  maxDistance: number;
  /** Easing rate toward the goal, 1/s. */
  rate: number;
}

export const ORBIT_LIMITS: OrbitLimits = {
  minPitch: (5 * Math.PI) / 180,
  maxPitch: (85 * Math.PI) / 180,
  minDistance: 12,
  // Far enough for a portrait phone to frame Saturn's orbit (about 333, `fitDistance`).
  maxDistance: 360,
  rate: 8,
};

/** The same limits with no easing: under reduced motion the camera goes straight to its goal. */
export const ORBIT_SNAP: OrbitLimits = { ...ORBIT_LIMITS, rate: Infinity };

export interface OrbitState {
  yaw: number;
  pitch: number;
  distance: number;
  goalYaw: number;
  goalPitch: number;
  goalDistance: number;
}

export function createOrbit(yaw: number, pitch: number, distance: number): OrbitState {
  return { yaw, pitch, distance, goalYaw: yaw, goalPitch: pitch, goalDistance: distance };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Turns the goal by `dYaw` and `dPitch` radians. */
export function turnOrbit(s: OrbitState, dYaw: number, dPitch: number, l = ORBIT_LIMITS): void {
  s.goalYaw += dYaw;
  s.goalPitch = clamp(s.goalPitch + dPitch, l.minPitch, l.maxPitch);
}

/** Multiplies the goal distance by `factor` (below 1 moves in). */
export function zoomOrbit(s: OrbitState, factor: number, l = ORBIT_LIMITS): void {
  s.goalDistance = clamp(s.goalDistance * factor, l.minDistance, l.maxDistance);
}

/** Sets the goal distance to `distance` (within limits): a new framing that the camera eases to. */
export function fitOrbit(s: OrbitState, distance: number, l = ORBIT_LIMITS): void {
  s.goalDistance = clamp(distance, l.minDistance, l.maxDistance);
}

/** Eases the camera toward its goal over `dt` seconds; frame-rate independent. */
export function stepOrbit(s: OrbitState, dt: number, l = ORBIT_LIMITS): void {
  const k = 1 - Math.exp(-l.rate * dt);
  s.yaw += (s.goalYaw - s.yaw) * k;
  s.pitch += (s.goalPitch - s.pitch) * k;
  // Ease distance in log space, so zooming feels the same near and far.
  s.distance *= Math.exp(Math.log(s.goalDistance / s.distance) * k);
}

/** The camera's position for `target`, written into `out`. */
export function orbitEye(s: OrbitState, target: Vec3, out: Vec3): Vec3 {
  const c = Math.cos(s.pitch);
  out.x = target.x + s.distance * c * Math.sin(s.yaw);
  out.y = target.y + s.distance * Math.sin(s.pitch);
  out.z = target.z + s.distance * c * Math.cos(s.yaw);
  return out;
}

/**
 * The camera distance at which a circle of `radius` in the ecliptic, centred on the target,
 * fits the view with the camera at `pitch` above it: every point of the circle inside both the
 * vertical field of view `fovDeg` and the horizontal one that `aspect` gives. Perspective is
 * counted, so the circle's near side (closer, so drawn larger) fits too. Found by bisection.
 */
export function fitDistance(radius: number, pitch: number, fovDeg: number, aspect: number): number {
  const tanV = Math.tan((fovDeg * Math.PI) / 360);
  const tanH = tanV * aspect;
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const fits = (d: number) => {
    for (let i = 0; i < FIT_SAMPLES; i++) {
      const a = (i / FIT_SAMPLES) * 2 * Math.PI;
      const x = radius * Math.cos(a);
      const z = radius * Math.sin(a);
      // The eye is at (0, d·sin p, d·cos p) looking at the origin: depth, then screen x and y.
      const depth = d - z * cp;
      const sy = -z * sp;
      if (depth <= 0 || Math.abs(x) > tanH * depth || Math.abs(sy) > tanV * depth) return false;
    }
    return true;
  };
  let lo = 0;
  let hi = radius;
  while (!fits(hi)) hi *= 2;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

const FIT_SAMPLES = 128;

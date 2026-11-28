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
  maxDistance: 260,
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

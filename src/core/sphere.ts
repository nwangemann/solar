import {
  stepController,
  type Bounds,
  type ControllerParams,
  type ControllerState,
} from './controller.ts';
import type { MoveIntent } from './input.ts';

/**
 * Walking on a sphere (ADR 4). The body's place is a unit vector `up` from the world's centre,
 * and it carries a tangent frame (`frameX`, `up`, `frameZ`, right-handed like three's x, y, z).
 * The flat controller runs unchanged in that frame: its velocity, heading and lean are local to
 * the frame, and each step its displacement in the tangent plane becomes a rotation of the
 * whole frame about the world's centre, along the great circle in that direction. Rotating the
 * frame with the position is parallel transport, so walking straight ahead follows a great
 * circle, and there are no latitudes, longitudes or poles to go wrong. Pure and allocation-free.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface SurfaceState {
  /** Sphere radius, world units. */
  radius: number;
  /** Unit vector from the centre to the body: its position on the unit sphere and its "up". */
  up: Vec3;
  /** Unit tangents: the frame's local +x and +z. `frameX = up × frameZ`. */
  frameX: Vec3;
  frameZ: Vec3;
}

/** No edges: the soft band and clamp in `stepController` never act on a sphere. */
export const UNBOUNDED: Bounds = {
  minX: -Infinity,
  maxX: Infinity,
  minZ: -Infinity,
  maxZ: Infinity,
};

/**
 * A body on a sphere of `radius` at `up` (default the top, +y), with its frame's +z toward
 * `towardZ` projected onto the tangent plane (default +z, or +x when that is parallel to `up`).
 */
export function createSurface(
  radius: number,
  up: Vec3 = { x: 0, y: 1, z: 0 },
  towardZ: Vec3 = { x: 0, y: 0, z: 1 },
): SurfaceState {
  const s: SurfaceState = {
    radius,
    up: { ...up },
    frameX: { x: 0, y: 0, z: 0 },
    frameZ: { ...towardZ },
  };
  normalise(s.up);
  if (Math.abs(dot(s.up, s.frameZ)) > 0.999 * Math.hypot(s.frameZ.x, s.frameZ.y, s.frameZ.z)) {
    s.frameZ.x = 1;
    s.frameZ.y = 0;
    s.frameZ.z = 0;
    if (Math.abs(s.up.x) > 0.999) {
      s.frameZ.x = 0;
      s.frameZ.z = 1;
    }
  }
  orthonormalise(s);
  return s;
}

/**
 * Moves the body `dx`, `dz` world units along the surface, measured in its frame's x and z: a
 * rotation of position and frame by angle `distance / radius` about `up × displacement`.
 */
export function moveOnSurface(s: SurfaceState, dx: number, dz: number): void {
  const { up, frameX: fx, frameZ: fz } = s;
  const distance = Math.hypot(dx, dz);
  if (!(distance > 0) || !(s.radius > 0)) return;
  const angle = distance / s.radius;
  // Unit direction d̂ in world space; it lies in the tangent plane, so up × d̂ is a unit axis.
  const dX = (fx.x * dx + fz.x * dz) / distance;
  const dY = (fx.y * dx + fz.y * dz) / distance;
  const dZ = (fx.z * dx + fz.z * dz) / distance;
  // Rotation axis k = up × d̂.
  const kx = up.y * dZ - up.z * dY;
  const ky = up.z * dX - up.x * dZ;
  const kz = up.x * dY - up.y * dX;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  rotate(up, kx, ky, kz, cos, sin);
  rotate(fx, kx, ky, kz, cos, sin);
  rotate(fz, kx, ky, kz, cos, sin);
  orthonormalise(s);
}

/**
 * One frame of walking: the flat controller steps in the body's frame (speed, heading, lean,
 * exactly as on flat ground), then its displacement moves the body along the sphere. The
 * controller's `x` and `z` are reset to 0 each step; only its velocity, heading and lean persist.
 */
export function stepSurfaceWalker(
  surface: SurfaceState,
  controller: ControllerState,
  intent: MoveIntent,
  dt: number,
  params: ControllerParams,
): void {
  controller.x = 0;
  controller.z = 0;
  stepController(controller, intent, dt, params, UNBOUNDED);
  moveOnSurface(surface, controller.x, controller.z);
  controller.x = 0;
  controller.z = 0;
}

/**
 * Keeps the body within `maxAngle` radians of the unit vector `centre` (a round platform on a
 * giant). Past the edge, it is carried back along the great circle toward `centre`, frame and
 * all, so its heading stays continuous. Returns true when it was moved.
 */
export function clampToCap(s: SurfaceState, centre: Vec3, maxAngle: number): boolean {
  const { up } = s;
  const c = Math.min(1, Math.max(-1, dot(up, centre)));
  const angle = Math.acos(c);
  if (angle <= maxAngle) return false;
  // Axis k = up × centre, unit; rotating about it by a positive angle moves up toward centre.
  let kx = up.y * centre.z - up.z * centre.y;
  let ky = up.z * centre.x - up.x * centre.z;
  let kz = up.x * centre.y - up.y * centre.x;
  const len = Math.hypot(kx, ky, kz);
  if (!(len > 1e-12)) return false;
  kx /= len;
  ky /= len;
  kz /= len;
  const back = angle - maxAngle;
  const cos = Math.cos(back);
  const sin = Math.sin(back);
  rotate(up, kx, ky, kz, cos, sin);
  rotate(s.frameX, kx, ky, kz, cos, sin);
  rotate(s.frameZ, kx, ky, kz, cos, sin);
  orthonormalise(s);
  return true;
}

/** Writes the body's world position (on the surface, feet at `up × radius`) into `out`. */
export function surfacePosition(s: SurfaceState, out: Vec3, height = 0): Vec3 {
  const r = s.radius + height;
  out.x = s.up.x * r;
  out.y = s.up.y * r;
  out.z = s.up.z * r;
  return out;
}

/**
 * Writes the rotation taking local x, y, z to `frameX`, `up`, `frameZ` into `out` (a unit
 * quaternion, three's x, y, z, w order) and returns it.
 */
export function frameQuaternion(s: SurfaceState, out: Quat): Quat {
  // Rotation matrix with columns frameX, up, frameZ.
  const m00 = s.frameX.x;
  const m10 = s.frameX.y;
  const m20 = s.frameX.z;
  const m01 = s.up.x;
  const m11 = s.up.y;
  const m21 = s.up.z;
  const m02 = s.frameZ.x;
  const m12 = s.frameZ.y;
  const m22 = s.frameZ.z;
  const trace = m00 + m11 + m22;
  if (trace > 0) {
    const k = 0.5 / Math.sqrt(trace + 1);
    out.w = 0.25 / k;
    out.x = (m21 - m12) * k;
    out.y = (m02 - m20) * k;
    out.z = (m10 - m01) * k;
  } else if (m00 > m11 && m00 > m22) {
    const k = 2 * Math.sqrt(1 + m00 - m11 - m22);
    out.w = (m21 - m12) / k;
    out.x = 0.25 * k;
    out.y = (m01 + m10) / k;
    out.z = (m02 + m20) / k;
  } else if (m11 > m22) {
    const k = 2 * Math.sqrt(1 + m11 - m00 - m22);
    out.w = (m02 - m20) / k;
    out.x = (m01 + m10) / k;
    out.y = 0.25 * k;
    out.z = (m12 + m21) / k;
  } else {
    const k = 2 * Math.sqrt(1 + m22 - m00 - m11);
    out.w = (m10 - m01) / k;
    out.x = (m02 + m20) / k;
    out.y = (m12 + m21) / k;
    out.z = 0.25 * k;
  }
  return out;
}

/**
 * Restores unit length and right angles after rounding: `up` is normalised, `frameZ` is made
 * perpendicular to it, and `frameX = up × frameZ`. Called after every move, so error never builds.
 */
export function orthonormalise(s: SurfaceState): void {
  const { up, frameX: fx, frameZ: fz } = s;
  normalise(up);
  const d = dot(fz, up);
  fz.x -= up.x * d;
  fz.y -= up.y * d;
  fz.z -= up.z * d;
  normalise(fz);
  fx.x = up.y * fz.z - up.z * fz.y;
  fx.y = up.z * fz.x - up.x * fz.z;
  fx.z = up.x * fz.y - up.y * fz.x;
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function normalise(v: Vec3): void {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len > 0) {
    v.x /= len;
    v.y /= len;
    v.z /= len;
  }
}

/** Rodrigues' rotation of `v` about the unit axis k by the angle with this cosine and sine. */
function rotate(v: Vec3, kx: number, ky: number, kz: number, cos: number, sin: number): void {
  const kv = kx * v.x + ky * v.y + kz * v.z;
  const cx = ky * v.z - kz * v.y;
  const cy = kz * v.x - kx * v.z;
  const cz = kx * v.y - ky * v.x;
  const t = kv * (1 - cos);
  const x = v.x * cos + cx * sin + kx * t;
  const y = v.y * cos + cy * sin + ky * t;
  const z = v.z * cos + cz * sin + kz * t;
  v.x = x;
  v.y = y;
  v.z = z;
}

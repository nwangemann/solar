import type { MoveIntent } from './input.ts';
import type { SurfaceState, Vec3 } from './sphere.ts';

/**
 * Pointer and touch movement on a world, as pure maths (ADR 12). Three sources feed one
 * `MoveIntent`, as in elemental:
 *
 * - the keyboard (`core/input.ts`), which always wins;
 * - the on-screen joystick, an analog vector whose length scales speed;
 * - a walk target set by clicking or tapping the ground: a point on the sphere, steered toward
 *   along the great circle and slowed on approach so the figure stops on it.
 *
 * Keyboard or joystick input cancels a walk target, so the player can always take over. The
 * joystick, the tap threshold and the floating stick are elemental's, copied unchanged; only
 * the walk target is new, because the ground is a sphere rather than a table.
 */

export interface SteeringParams {
  /** Distance along the surface at which the walk target counts as reached, world units. */
  arriveRadius: number;
  /** Distance over which the approach slows from full speed to a stop, world units. */
  slowRadius: number;
  /** Joystick travel from centre to full deflection, px, and the dead zone as a fraction of it. */
  stickRadius: number;
  stickDeadZone: number;
}

/** Where a click or tap asked the figure to go: a unit vector from the world's centre. */
export interface WalkTarget {
  active: boolean;
  x: number;
  y: number;
  z: number;
}

/**
 * Joystick deflection in the walker's frame, length 0–1. Screen right is +x and screen up is
 * −z: the camera holds the walker's frame (ADR 4), so this is "away from the viewer".
 */
export interface Stick {
  x: number;
  z: number;
}

export function createWalkTarget(): WalkTarget {
  return { active: false, x: 0, y: 1, z: 0 };
}

export function createStick(): Stick {
  return { x: 0, z: 0 };
}

/** Points the walk target at the direction of `p` from the centre (any length but zero). */
export function setWalkTarget(t: WalkTarget, p: Vec3): boolean {
  const len = Math.hypot(p.x, p.y, p.z);
  if (!(len > 0)) return false;
  t.x = p.x / len;
  t.y = p.y / len;
  t.z = p.z / len;
  t.active = true;
  return true;
}

export function clearWalkTarget(t: WalkTarget): void {
  t.active = false;
}

/**
 * Keeps a walk target within `maxAngle` radians of `centre` (a giant's platform), moving it
 * along the great circle toward `centre`, so a tap past the edge walks to the edge and stops.
 */
export function clampTargetToCap(t: WalkTarget, centre: Vec3, maxAngle: number): void {
  const c = Math.min(1, Math.max(-1, t.x * centre.x + t.y * centre.y + t.z * centre.z));
  const angle = Math.acos(c);
  if (angle <= maxAngle) return;
  // Slerp from centre toward the target by maxAngle.
  const sin = Math.sin(angle);
  if (!(sin > 1e-9)) {
    // Opposite the centre: any edge point will do; the centre itself is a safe choice.
    t.x = centre.x;
    t.y = centre.y;
    t.z = centre.z;
    return;
  }
  const a = Math.sin(angle - maxAngle) / sin;
  const b = Math.sin(maxAngle) / sin;
  const x = centre.x * a + t.x * b;
  const y = centre.y * a + t.y * b;
  const z = centre.z * a + t.z * b;
  const len = Math.hypot(x, y, z);
  t.x = x / len;
  t.y = y / len;
  t.z = z / len;
}

/**
 * Where a ray from (`o`) along the unit direction `d` first meets a sphere of `radius` at the
 * origin, written into `out`. Returns false when it misses (the tap was on the sky) or the
 * sphere is behind the ray.
 */
export function raySphere(o: Vec3, d: Vec3, radius: number, out: Vec3): boolean {
  const b = o.x * d.x + o.y * d.y + o.z * d.z;
  const c = o.x * o.x + o.y * o.y + o.z * o.z - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return false;
  const root = Math.sqrt(disc);
  let t = -b - root;
  if (t < 0) t = -b + root;
  if (t < 0) return false;
  out.x = o.x + d.x * t;
  out.y = o.y + d.y * t;
  out.z = o.z + d.z * t;
  return true;
}

/**
 * Joystick deflection from the knob's screen offset (`dx` right, `dy` down, px). Writes into
 * `out`: length 0 inside the dead zone, rising linearly to 1 at `stickRadius`, capped there.
 */
export function stickFromOffset(dx: number, dy: number, p: SteeringParams, out: Stick): Stick {
  const r = Math.max(1, p.stickRadius);
  const len = Math.hypot(dx, dy) / r;
  const dead = Math.min(0.99, Math.max(0, p.stickDeadZone));
  if (len <= dead) {
    out.x = 0;
    out.z = 0;
    return out;
  }
  const mag = Math.min(1, (len - dead) / (1 - dead));
  out.x = (dx / r / len) * mag;
  out.z = (dy / r / len) * mag;
  return out;
}

/** Knob offset in px for drawing, clamped to the joystick's radius. Writes into `out`. */
export function clampKnob(dx: number, dy: number, radius: number, out: Stick): Stick {
  const len = Math.hypot(dx, dy);
  const k = len > radius && len > 0 ? radius / len : 1;
  out.x = dx * k;
  out.z = dy * k;
  return out;
}

/** Distance along the surface from the walker to the target, world units. */
export function targetDistance(s: SurfaceState, t: WalkTarget): number {
  const c = Math.min(1, Math.max(-1, s.up.x * t.x + s.up.y * t.y + s.up.z * t.z));
  return Math.acos(c) * s.radius;
}

/**
 * Combines the sources into `intent` for a walker at `surface`. `intent` arrives holding the
 * keyboard's intent (from `moveIntent`); if it is non-zero it is kept and the walk target is
 * dropped. Otherwise a deflected joystick drives it (and drops the target), or else the active
 * walk target does: its direction in the walker's tangent frame, at full speed until
 * `slowRadius` from it. Reaching the target clears it. Returns `intent`.
 */
export function steer(
  intent: MoveIntent,
  stick: Stick,
  target: WalkTarget,
  surface: SurfaceState,
  p: SteeringParams,
): MoveIntent {
  if (intent.x !== 0 || intent.z !== 0) {
    target.active = false;
    return intent;
  }
  if (stick.x !== 0 || stick.z !== 0) {
    target.active = false;
    intent.x = stick.x;
    intent.z = stick.z;
    return intent;
  }
  if (!target.active) return intent;
  const dist = targetDistance(surface, target);
  if (dist <= p.arriveRadius) {
    target.active = false;
    return intent;
  }
  const { frameX: fx, frameZ: fz } = surface;
  // The target's direction projected on the tangent plane, in the frame's x and z.
  let dx = fx.x * target.x + fx.y * target.y + fx.z * target.z;
  let dz = fz.x * target.x + fz.y * target.y + fz.z * target.z;
  let len = Math.hypot(dx, dz);
  if (!(len > 1e-9)) {
    // Straight through the world: every way is shortest, so walk ahead (away from the viewer).
    dx = 0;
    dz = -1;
    len = 1;
  }
  const speed = Math.min(1, dist / Math.max(p.slowRadius, 1e-6));
  intent.x = (dx / len) * speed;
  intent.z = (dz / len) * speed;
  return intent;
}

/** Longest press, ms, and largest drift, px, that still count as a tap rather than a drag. */
export const TAP_MAX_MS = 500;
export const TAP_MAX_PX = 10;

/** True when a press that lasted `ms` and drifted `px` is a tap (or a click). */
export function isTap(ms: number, px: number): boolean {
  return ms <= TAP_MAX_MS && px <= TAP_MAX_PX;
}

/**
 * A floating joystick: on phones the stick appears where the thumb lands instead of in a fixed
 * place. A touch on the scene is first only a candidate; it becomes a stick, centred on where it
 * landed, once it drifts past the tap threshold (`TAP_MAX_PX`), so a short still touch stays a
 * walk tap. A second finger cancels it. Deflection uses `stickFromOffset`, as the fixed
 * joystick does.
 */
export interface FloatingStick {
  /** The finger being followed, or null. */
  pointer: number | null;
  /** Where it landed, px; the stick's centre once engaged. */
  ox: number;
  oy: number;
  /** True once the finger has drifted far enough to be a stick rather than a tap. */
  engaged: boolean;
}

export function createFloatingStick(): FloatingStick {
  return { pointer: null, ox: 0, oy: 0, engaged: false };
}

/**
 * A finger goes down at (x, y); `fingers` counts the fingers now down, this one included. The
 * first finger becomes the candidate; any further finger cancels the stick (writing zero into
 * `out`). Returns true when a stick that was engaged was cancelled.
 */
export function floatPress(
  s: FloatingStick,
  id: number,
  x: number,
  y: number,
  fingers: number,
  out: Stick,
): boolean {
  if (fingers > 1) return floatCancel(s, out);
  if (s.pointer !== null) return false;
  s.pointer = id;
  s.ox = x;
  s.oy = y;
  s.engaged = false;
  return false;
}

/**
 * The finger `id` moved to (x, y). Engages the stick once it has drifted past `TAP_MAX_PX`, and
 * while engaged writes its deflection into `out`. Returns whether the stick is engaged.
 */
export function floatMove(
  s: FloatingStick,
  id: number,
  x: number,
  y: number,
  p: SteeringParams,
  out: Stick,
): boolean {
  if (id !== s.pointer) return s.engaged;
  const dx = x - s.ox;
  const dy = y - s.oy;
  if (!s.engaged && Math.hypot(dx, dy) > TAP_MAX_PX) s.engaged = true;
  if (s.engaged) stickFromOffset(dx, dy, p, out);
  return s.engaged;
}

/** The finger `id` lifted or was lost. Ends the stick if it was that finger. Returns true then. */
export function floatRelease(s: FloatingStick, id: number, out: Stick): boolean {
  if (id !== s.pointer) return false;
  floatCancel(s, out);
  return true;
}

/** Ends the stick and zeroes `out`. Returns true when it had been engaged. */
export function floatCancel(s: FloatingStick, out: Stick): boolean {
  const was = s.engaged;
  s.pointer = null;
  s.engaged = false;
  out.x = 0;
  out.z = 0;
  return was;
}

/**
 * The marker a tap leaves on its walk target, so a far tap reads as heard: it pulses once and
 * then holds, faint, until the figure arrives or the walk is taken over. As in elemental.
 */
export interface TapMarker {
  live: boolean;
  x: number;
  y: number;
  z: number;
  /** Seconds since the tap. */
  age: number;
}

export interface MarkerLook {
  scale: number;
  opacity: number;
}

export interface MarkerParams {
  /** Length of the pulse, s, and the opacity it settles to. */
  markerPulse: number;
  markerOpacity: number;
}

/** How much larger than its resting size the marker starts its pulse. */
export const PULSE_GROWTH = 0.6;

export function createTapMarker(): TapMarker {
  return { live: false, x: 0, y: 1, z: 0, age: 0 };
}

/** Starts the marker on a walk target just set by a tap. */
export function placeTapMarker(m: TapMarker, target: WalkTarget): void {
  m.live = target.active;
  m.x = target.x;
  m.y = target.y;
  m.z = target.z;
  m.age = 0;
}

/**
 * Advances the marker by dt seconds. It stays live only while the walk target it marks is still
 * the active one; anything that clears or moves the target ends it. Returns whether it is live.
 */
export function stepTapMarker(m: TapMarker, target: WalkTarget, dt: number): boolean {
  if (!m.live) return false;
  if (!target.active || target.x !== m.x || target.y !== m.y || target.z !== m.z) {
    m.live = false;
    return false;
  }
  m.age += dt;
  return true;
}

/**
 * Scale (1 = resting size) and opacity at a given age, written into `out`. The pulse eases out
 * over `markerPulse` seconds from 1 + PULSE_GROWTH and full opacity to 1 and `markerOpacity`.
 * Under reduced motion the size stays put and only the opacity settles.
 */
export function tapMarkerLook(
  age: number,
  p: MarkerParams,
  reducedMotion: boolean,
  out: MarkerLook,
): MarkerLook {
  const t = p.markerPulse > 0 ? Math.min(1, Math.max(0, age / p.markerPulse)) : 1;
  const ease = 1 - (1 - t) * (1 - t);
  out.scale = reducedMotion ? 1 : 1 + PULSE_GROWTH * (1 - ease);
  out.opacity = p.markerOpacity + (1 - p.markerOpacity) * (1 - ease);
  return out;
}

import { damp } from './damp.ts';
import { formatRatio } from './compare.ts';

/**
 * Jumping under a world's real gravity. The figure leaves the ground at the same speed on every
 * world (same legs), so how high and how long it flies scale exactly as 1 / gravity: on the
 * Moon (1.6 m/s²) about 6× higher and 6× longer than on Earth (9.8 m/s²). The flight is the
 * exact parabola for constant gravity, along the surface normal. Pure and allocation-free.
 */

/** Earth's surface gravity in the data (NASA fact sheet), m/s²: the reference for landing weight. */
export const EARTH_GRAVITY = 9.8;

export interface JumpParams {
  /** Take-off speed, m/s (a good standing jump on Earth: about 0.46 m high). */
  takeoffSpeed: number;
  /** Metres per world unit: sets how big a metre looks next to the figure. */
  metresPerUnit: number;
  /** Fraction of the ground acceleration available in the air (steering mid-jump). */
  airControl: number;
  /** A press this long before landing still jumps on touchdown, s. */
  bufferTime: number;
  /** Landing squash on Earth, fraction of height; scales with √(g / Earth's) up to `maxSquash`. */
  landSquash: number;
  maxSquash: number;
  /** How fast the landing squash recovers, 1/s. */
  squashRate: number;
}

export interface JumpState {
  /** Height of the feet above the surface, world units. */
  height: number;
  /** Speed along the surface normal, world units/s (+ up). */
  velocity: number;
  airborne: boolean;
  /** Seconds a pending press stays valid; 0 when none. */
  buffered: number;
  /** Current landing squash, fraction of height. */
  squash: number;
  /** True for the one step in which the figure left the ground. */
  tookOff: boolean;
  /** True for the one step in which it landed. */
  landed: boolean;
}

export function createJump(): JumpState {
  return {
    height: 0,
    velocity: 0,
    airborne: false,
    buffered: 0,
    squash: 0,
    tookOff: false,
    landed: false,
  };
}

/** Peak height of a jump, metres, under `gravity` m/s². */
export function jumpHeightM(gravity: number, p: JumpParams): number {
  return (p.takeoffSpeed * p.takeoffSpeed) / (2 * gravity);
}

/** Time from take-off to landing, s. */
export function airTime(gravity: number, p: JumpParams): number {
  return (2 * p.takeoffSpeed) / gravity;
}

/** Asks for a jump: taken now on the ground, or on touchdown if it lands within `bufferTime`. */
export function requestJump(s: JumpState, p: JumpParams): void {
  s.buffered = p.bufferTime;
}

/** Advances the jump by `dt` s under `gravity` m/s². */
export function stepJump(s: JumpState, gravity: number, dt: number, p: JumpParams): void {
  s.tookOff = false;
  s.landed = false;
  if (dt <= 0 || !(gravity > 0)) return;
  const g = gravity / p.metresPerUnit;
  if (s.airborne) {
    // Exact for constant gravity, so the peak and the flight time do not depend on frame rate.
    s.height += s.velocity * dt - 0.5 * g * dt * dt;
    s.velocity -= g * dt;
    if (s.height <= 0) {
      s.height = 0;
      s.velocity = 0;
      s.airborne = false;
      s.landed = true;
      s.squash = Math.min(p.maxSquash, p.landSquash * Math.sqrt(gravity / EARTH_GRAVITY));
    }
  } else {
    s.squash = damp(s.squash, 0, p.squashRate, dt);
  }
  if (!s.airborne && s.buffered > 0) {
    s.buffered = 0;
    s.airborne = true;
    s.tookOff = true;
    s.velocity = p.takeoffSpeed / p.metresPerUnit;
  } else {
    s.buffered = Math.max(0, s.buffered - dt);
  }
}

/** 1 while in the air, 0 on the ground: drives the arms-up gesture in `core/gait.ts`. */
export function airLift(s: JumpState): number {
  return s.airborne ? 1 : 0;
}

export interface GravityWorld {
  name: string;
  /** Surface gravity, m/s² (NASA fact sheet). */
  gravity: number;
}

/**
 * The note shown on the first jump on a world, comparing it with the last world (or Earth):
 * "On the Moon you jump 6.1× as high as on Earth and stay up 6.1× as long. Gravity here is
 * 1.6 m/s², 0.16× Earth's (NASA)."
 */
export function jumpNotice(here: GravityWorld, last: GravityWorld): string {
  const gravity = `Gravity here is ${here.gravity} m/s²`;
  const ratio = last.gravity / here.gravity;
  if (Math.abs(ratio - 1) < 0.05) {
    return `On ${here.name} you jump about as high as on ${last.name}. ${gravity} (NASA).`;
  }
  const scale = formatRatio(ratio);
  return (
    `On ${here.name} you jump ${scale}× as high as on ${last.name} and stay up ${scale}× as long. ` +
    `${gravity}, ${formatRatio(here.gravity / last.gravity)}× ${possessive(last.name)} (NASA).`
  );
}

function possessive(name: string): string {
  return name.endsWith('s') ? `${name}'` : `${name}'s`;
}

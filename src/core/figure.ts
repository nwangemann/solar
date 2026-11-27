import { createPose, poseOf, type GaitParams, type GaitState, type Pose } from './gait.ts';
import { CHARACTER_COLOR, EYE_COLOR } from './palette.ts';

/** What the figure draws this frame; the walker writes it, the figure reads it. */
export interface FigureMotion {
  pose: Pose;
  /** Sideways tilt, radians; positive while turning toward increasing heading. */
  lean: number;
  /** Extra squash on landing, as a fraction of height (0 when none). */
  squash: number;
}

export function createMotion(): FigureMotion {
  return { pose: createPose(), lean: 0, squash: 0 };
}

/** Writes this frame's pose, lean and landing squash into `out`, allocating nothing. */
export function updateMotion(
  out: FigureMotion,
  gait: GaitState,
  p: GaitParams,
  lean: number,
  squash = 0,
): void {
  poseOf(gait, p, out.pose);
  out.lean = lean;
  out.squash = squash;
}

/**
 * The figure's shape as numbers: elemental's procedural bean (a capsule body, two eyes, stub
 * arms and two flattened feet), every size derived from the body's radius and height exactly as
 * elemental derives it. The scene builds its meshes from this, and `figure.test.ts` pins the
 * values, so the figure cannot drift from elemental's by accident (ADR 3).
 */
export interface FigureLayout {
  /** Capsule body: radius, straight length between the caps, cap and radial segments. */
  body: { radius: number; length: number; capSegments: number; radialSegments: number };
  /** Centre of the body above the feet's ground, at rest. */
  bodyY: number;
  eye: {
    radius: number;
    widthSegments: number;
    heightSegments: number;
    /** Right eye at +x; the left one mirrors it. Relative to the body centre. */
    x: number;
    y: number;
    z: number;
    scale: readonly [number, number, number];
  };
  arm: {
    radius: number;
    /** Shoulder to hand tip; the capsule hangs below the shoulder pivot. */
    length: number;
    capSegments: number;
    radialSegments: number;
    /** Shoulder pivots, relative to the body centre (left arm at +x). */
    shoulderX: number;
    shoulderY: number;
  };
  foot: {
    radius: number;
    widthSegments: number;
    heightSegments: number;
    /** Foot centres: left at +x. */
    x: number;
    y: number;
    scale: readonly [number, number, number];
  };
  skin: { color: string; roughness: number };
  ink: { color: string; roughness: number };
}

export function figureLayout(radius: number, height: number): FigureLayout {
  const footRadius = radius * 0.38;
  const armRadius = radius * 0.22;
  return {
    body: { radius, length: height - radius * 2, capSegments: 8, radialSegments: 20 },
    bodyY: footRadius * 1.1 + height / 2,
    eye: {
      radius: radius * 0.11,
      widthSegments: 12,
      heightSegments: 8,
      x: radius * 0.36,
      y: height * 0.2,
      z: radius * 0.92,
      scale: [1, 1.4, 0.6],
    },
    arm: {
      radius: armRadius,
      length: height * 0.32,
      capSegments: 4,
      radialSegments: 10,
      shoulderX: radius + armRadius * 0.15,
      shoulderY: height * 0.08,
    },
    foot: {
      radius: footRadius,
      widthSegments: 14,
      heightSegments: 10,
      x: radius * 0.5,
      y: footRadius * 0.55,
      scale: [1, 0.55, 1.35],
    },
    skin: { color: CHARACTER_COLOR, roughness: 0.6 },
    ink: { color: EYE_COLOR, roughness: 0.3 },
  };
}

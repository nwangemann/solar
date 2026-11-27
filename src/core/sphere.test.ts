import { describe, expect, it } from 'vitest';
import { CONFIG } from './config.ts';
import { createController, stepController, type ControllerParams } from './controller.ts';
import type { MoveIntent } from './input.ts';
import {
  UNBOUNDED,
  clampToCap,
  createSurface,
  frameQuaternion,
  moveOnSurface,
  stepSurfaceWalker,
  surfacePosition,
  type Quat,
  type SurfaceState,
  type Vec3,
} from './sphere.ts';

const P: ControllerParams = CONFIG.character;
const R = 6;
const FORWARD: MoveIntent = { x: 0, z: -1, slow: false };
const STILL: MoveIntent = { x: 0, z: 0, slow: false };

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const len = (v: Vec3) => Math.hypot(v.x, v.y, v.z);
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function expectOrthonormal(s: SurfaceState, eps = 1e-12) {
  expect(len(s.up)).toBeCloseTo(1, 12);
  expect(len(s.frameX)).toBeCloseTo(1, 12);
  expect(len(s.frameZ)).toBeCloseTo(1, 12);
  expect(Math.abs(dot(s.up, s.frameX))).toBeLessThan(eps);
  expect(Math.abs(dot(s.up, s.frameZ))).toBeLessThan(eps);
  expect(Math.abs(dot(s.frameX, s.frameZ))).toBeLessThan(eps);
  // Right-handed like three: frameX × up = frameZ.
  const { frameX: x, up: y, frameZ: z } = s;
  expect(x.y * y.z - x.z * y.y).toBeCloseTo(z.x, 12);
  expect(x.z * y.x - x.x * y.z).toBeCloseTo(z.y, 12);
  expect(x.x * y.y - x.y * y.x).toBeCloseTo(z.z, 12);
}

/** Rotates v by unit quaternion q. */
function applyQuat(q: Quat, v: Vec3): Vec3 {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

describe('createSurface', () => {
  it('starts on top with the frame matching the flat ground', () => {
    const s = createSurface(R);
    expect(s.up).toEqual({ x: 0, y: 1, z: 0 });
    expect(s.frameX).toEqual({ x: 1, y: 0, z: 0 });
    expect(s.frameZ).toEqual({ x: 0, y: 0, z: 1 });
  });

  it('builds a valid frame at any point, including the poles of any axis', () => {
    for (const up of [
      { x: 0, y: 0, z: 1 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: -1, z: 0 },
      { x: 1, y: 2, z: -3 },
    ]) {
      expectOrthonormal(createSurface(R, up));
    }
  });

  it('copies its inputs rather than keeping them', () => {
    const up = { x: 0, y: 2, z: 0 };
    createSurface(R, up);
    expect(up).toEqual({ x: 0, y: 2, z: 0 });
  });
});

describe('moveOnSurface', () => {
  it('moves the right arc length in the frame direction', () => {
    const s = createSurface(R);
    moveOnSurface(s, 0, R * (Math.PI / 2));
    // A quarter circle along +z from the top lands on +z, and the frame's +z now points down.
    expect(s.up.x).toBeCloseTo(0, 12);
    expect(s.up.y).toBeCloseTo(0, 12);
    expect(s.up.z).toBeCloseTo(1, 12);
    expect(s.frameZ.y).toBeCloseTo(-1, 12);
    expect(s.frameX.x).toBeCloseTo(1, 12);
  });

  it('ignores a zero step', () => {
    const s = createSurface(R);
    moveOnSurface(s, 0, 0);
    expect(s).toEqual(createSurface(R));
  });

  it('returns to its start with its starting frame after a full great-circle lap', () => {
    for (const [dirX, dirZ] of [
      [0, -1],
      [1, 0],
      [0.6, 0.8],
    ] as const) {
      const s = createSurface(R, { x: 0.3, y: 0.9, z: -0.2 });
      const start = structuredClone(s);
      const steps = 60 * 60; // a minute at 60 fps
      const step = (2 * Math.PI * R) / steps;
      for (let i = 0; i < steps; i++) moveOnSurface(s, dirX * step, dirZ * step);
      expect(dist(s.up, start.up)).toBeLessThan(1e-9);
      expect(dist(s.frameX, start.frameX)).toBeLessThan(1e-9);
      expect(dist(s.frameZ, start.frameZ)).toBeLessThan(1e-9);
    }
  });

  it('walks over a pole continuously, with no flip in the frame', () => {
    // Start on the equator, walk north (+y) over the north pole and on down the other side.
    const s = createSurface(R, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 });
    const step = 0.01;
    let prevUp = { ...s.up };
    let prevX = { ...s.frameX };
    let nearest = Infinity;
    for (let i = 0; i < Math.round((Math.PI * R) / step); i++) {
      moveOnSurface(s, 0, step);
      // Each step moves up by angle step/R and turns frameX by (almost) nothing.
      expect(dist(s.up, prevUp)).toBeCloseTo(2 * Math.sin(step / R / 2), 12);
      expect(dist(s.frameX, prevX)).toBeLessThan(1e-12);
      nearest = Math.min(nearest, dist(s.up, { x: 0, y: 1, z: 0 }));
      prevUp = { ...s.up };
      prevX = { ...s.frameX };
    }
    expect(nearest).toBeLessThan(step / R);
    // Half a lap: the far side of the equator.
    expect(s.up.z).toBeCloseTo(-1, 6);
    expectOrthonormal(s);
  });

  it('turns the frame by the enclosed area round a loop (parallel transport)', () => {
    // Equator → north pole → back to the equator a quarter round → home: a triangle with three
    // right angles encloses an eighth of the sphere, so the frame comes back turned by π/2.
    const s = createSurface(R, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 });
    const quarter = (R * Math.PI) / 2;
    moveOnSurface(s, 0, quarter); // north, to the pole
    moveOnSurface(s, quarter, 0); // along frameX, down to the equator
    moveOnSurface(s, 0, -quarter); // back along the equator to the start
    expect(dist(s.up, { x: 0, y: 0, z: 1 })).toBeLessThan(1e-12);
    // frameZ began as north (+y); it now points along the equator.
    expect(Math.abs(s.frameZ.y)).toBeLessThan(1e-12);
    expect(Math.abs(s.frameX.y)).toBeCloseTo(1, 12);
  });

  it('stays orthonormal over a long random walk', () => {
    const s = createSurface(R);
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let i = 0; i < 100_000; i++) moveOnSurface(s, rand() * 0.05, rand() * 0.05);
    expectOrthonormal(s);
  });
});

describe('stepSurfaceWalker', () => {
  it('keeps the flat controller’s feel: same velocity, heading and lean', () => {
    const flat = createController(0, 0);
    const round = createController(0, 0);
    const s = createSurface(R);
    const intents: MoveIntent[] = [
      FORWARD,
      { x: 1, z: 0, slow: false },
      { x: 0.6, z: 0.8, slow: true },
      STILL,
    ];
    for (const intent of intents) {
      for (let i = 0; i < 90; i++) {
        stepController(flat, intent, 1 / 60, P, UNBOUNDED);
        stepSurfaceWalker(s, round, intent, 1 / 60, P);
        expect(round.vx).toBe(flat.vx);
        expect(round.vz).toBe(flat.vz);
        expect(round.heading).toBe(flat.heading);
        expect(round.lean).toBe(flat.lean);
      }
    }
    expect(round.x).toBe(0);
    expect(round.z).toBe(0);
  });

  it('walks all the way round and passes its start', () => {
    const s = createSurface(R);
    const c = createController(0, 0);
    const start = { ...s.up };
    const lapSeconds = (2 * Math.PI * R) / P.moveSpeed;
    let travelled = 0;
    let nearestAfterHalf = Infinity;
    const steps = Math.round((lapSeconds + 1) * 60);
    for (let i = 0; i < steps; i++) {
      const before = { ...s.up };
      stepSurfaceWalker(s, c, FORWARD, 1 / 60, P);
      travelled += 2 * R * Math.asin(Math.min(1, dist(before, s.up) / 2));
      if (travelled > Math.PI * R) nearestAfterHalf = Math.min(nearestAfterHalf, dist(s.up, start));
    }
    expect(travelled).toBeGreaterThan(2 * Math.PI * R);
    // Straight ahead is a great circle: it comes back through the start point.
    expect(nearestAfterHalf * R).toBeLessThan(0.05);
    expectOrthonormal(s);
  });
});

describe('surfacePosition and frameQuaternion', () => {
  it('places the feet on the surface, raised by a height', () => {
    const s = createSurface(R, { x: 3, y: 0, z: 4 });
    expect(dist(surfacePosition(s, { x: 0, y: 0, z: 0 }), { x: 3.6, y: 0, z: 4.8 })).toBeLessThan(
      1e-12,
    );
    const raised = surfacePosition(s, { x: 0, y: 0, z: 0 }, 1);
    expect(raised.x).toBeCloseTo(4.2, 12);
    expect(raised.z).toBeCloseTo(5.6, 12);
  });

  it('turns local axes onto the frame from anywhere on the sphere', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const q = { x: 0, y: 0, z: 0, w: 1 };
    for (let i = 0; i < 200; i++) {
      const s = createSurface(
        R,
        { x: rand(), y: rand(), z: rand() },
        { x: rand(), y: rand(), z: rand() },
      );
      frameQuaternion(s, q);
      expect(Math.hypot(q.x, q.y, q.z, q.w)).toBeCloseTo(1, 12);
      for (const [local, world] of [
        [{ x: 1, y: 0, z: 0 }, s.frameX],
        [{ x: 0, y: 1, z: 0 }, s.up],
        [{ x: 0, y: 0, z: 1 }, s.frameZ],
      ] as const) {
        expect(dist(applyQuat(q, local), world)).toBeLessThan(1e-12);
      }
    }
  });
});

const angleTo = (a: Vec3, b: Vec3) => Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));

describe('clampToCap', () => {
  const TOP: Vec3 = { x: 0, y: 1, z: 0 };

  it('leaves a body inside the cap alone', () => {
    const s = createSurface(R);
    moveOnSurface(s, 0, -1);
    const before = { ...s.up };
    expect(clampToCap(s, TOP, 0.25)).toBe(false);
    expect(s.up).toEqual(before);
  });

  it('carries a body past the edge back onto it, frame and all', () => {
    const s = createSurface(R);
    moveOnSurface(s, 0.5, -2.5);
    const heading = { ...s.frameZ };
    expect(clampToCap(s, TOP, 0.25)).toBe(true);
    expect(angleTo(s.up, TOP)).toBeCloseTo(0.25, 12);
    // Pulled straight back along the line it walked out on, so the frame barely turns.
    expect(angleTo(s.frameZ, heading)).toBeLessThan(0.25);
    expect(Math.hypot(s.up.x, s.up.y, s.up.z)).toBeCloseTo(1, 12);
  });

  it('holds a body walking straight at the edge', () => {
    const s = createSurface(R);
    const c = createController(0, 0);
    for (let i = 0; i < 600; i++) {
      stepSurfaceWalker(s, c, FORWARD, 1 / 60, P);
      clampToCap(s, TOP, 1.6 / R);
    }
    expect(angleTo(s.up, TOP)).toBeCloseTo(1.6 / R, 9);
  });
});

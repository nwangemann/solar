import { describe, expect, it } from 'vitest';
import { CONFIG } from './config.ts';
import { createJump, stepJump } from './jump.ts';
import {
  TRAVEL,
  arcPoint,
  arcPoints,
  arcTangent,
  createArc,
  dropVelocity,
  easeInOut,
  travelSeconds,
} from './travel.ts';
import { gravityOf, WORLD_IDS } from './worlds.ts';

const p = { x: 0, y: 0, z: 0 };

describe('the launch arc', () => {
  const from = { x: 20, y: 0, z: 0 };
  const to = { x: -40, y: 2, z: 0 };
  const arc = createArc(from, to);

  it('starts on the first world and ends on the second', () => {
    expect(arcPoint(arc, 0, p)).toEqual(from);
    const end = arcPoint(arc, 1, p);
    expect(end.x).toBeCloseTo(to.x, 12);
    expect(end.y).toBeCloseTo(to.y, 12);
  });

  it('clears the Sun when the worlds face each other across it', () => {
    // The midpoint of the straight line is near the Sun; the arc's peak is well above it.
    const mid = arcPoint(arc, 0.5, p);
    expect(mid.y - 1).toBeCloseTo(TRAVEL.minLift + arc.distance * TRAVEL.liftPerUnit, 10);
    expect(mid.y).toBeGreaterThan(15);
  });

  it('points along the flight', () => {
    const t = arcTangent(arc, 0.5, { x: 0, y: 0, z: 0 });
    expect(t.x).toBeLessThan(0);
    expect(Math.abs(t.y)).toBeLessThan(Math.abs(t.x));
    expect(arcTangent(arc, 0, { x: 0, y: 0, z: 0 }).y).toBeGreaterThan(0);
  });

  it('samples a trail from end to end', () => {
    const pts = arcPoints(arc, 8);
    expect(pts.length).toBe(27);
    expect(pts[0]).toBe(20);
    expect(pts[24]).toBeCloseTo(-40, 5);
  });

  it('copies its ends, so later changes to the inputs do not move it', () => {
    const a = { x: 1, y: 0, z: 0 };
    const c = createArc(a, { x: 2, y: 0, z: 0 });
    a.x = 9;
    expect(c.from.x).toBe(1);
  });
});

describe('flight time', () => {
  it('grows with distance between its limits', () => {
    expect(travelSeconds(0)).toBe(TRAVEL.minSeconds);
    expect(travelSeconds(1000)).toBe(TRAVEL.maxSeconds);
    expect(travelSeconds(30)).toBeGreaterThan(travelSeconds(5));
  });

  it('eases in and out', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBe(0.5);
    expect(easeInOut(2)).toBe(1);
    expect(easeInOut(0.1)).toBeLessThan(0.1);
  });
});

/** Steps a landing drop at 60 Hz and returns its duration, s. */
function dropTime(gravity: number): number {
  const s = createJump();
  s.airborne = true;
  s.height = TRAVEL.dropHeight;
  s.velocity = dropVelocity(gravity, CONFIG.jump.metresPerUnit);
  let t = 0;
  while (s.airborne && t < 10) {
    stepJump(s, gravity, 1 / 60, CONFIG.jump);
    t += 1 / 60;
  }
  return t;
}

describe('the landing drop', () => {
  it('falls freely where gravity is strong', () => {
    expect(dropVelocity(gravityOf('earth'), CONFIG.jump.metresPerUnit)).toBe(0);
    expect(dropVelocity(gravityOf('jupiter'), CONFIG.jump.metresPerUnit)).toBe(0);
    // 5 m on Earth: about one second.
    expect(dropTime(gravityOf('earth'))).toBeCloseTo(1.01, 1);
  });

  it('never takes longer than the limit, even on Pluto', () => {
    for (const id of WORLD_IDS) {
      expect(dropTime(gravityOf(id))).toBeLessThanOrEqual(TRAVEL.maxDropSeconds + 1 / 60 + 1e-9);
    }
    expect(dropVelocity(gravityOf('pluto'), CONFIG.jump.metresPerUnit)).toBeLessThan(0);
  });

  it('lands harder on Jupiter than on the Moon', () => {
    expect(dropTime(gravityOf('jupiter'))).toBeLessThan(dropTime(gravityOf('moon')));
  });
});

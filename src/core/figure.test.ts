import { describe, expect, it } from 'vitest';
import { CONFIG } from './config.ts';
import { createMotion, figureLayout, updateMotion } from './figure.ts';
import { createGait, stepGait } from './gait.ts';

// The numbers below are elemental's figure (src/scene/Character.tsx and src/core/config.ts in
// that repo, v0.3.1). If one of these fails, the figure no longer matches elemental's: change it
// on purpose, with a decision record, or not at all.
describe('the figure', () => {
  const c = CONFIG.character;
  const f = figureLayout(c.radius, c.height);

  it("has elemental's size", () => {
    expect(c.radius).toBe(0.2);
    expect(c.height).toBe(0.62);
  });

  it("has elemental's proportions", () => {
    expect(f.body).toEqual({
      radius: 0.2,
      length: expect.closeTo(0.22, 10),
      capSegments: 8,
      radialSegments: 20,
    });
    expect(f.bodyY).toBeCloseTo(0.3936, 10);
    expect(f.eye.radius).toBeCloseTo(0.022, 10);
    expect([f.eye.x, f.eye.y, f.eye.z]).toEqual([
      expect.closeTo(0.072, 10),
      expect.closeTo(0.124, 10),
      expect.closeTo(0.184, 10),
    ]);
    expect(f.eye.scale).toEqual([1, 1.4, 0.6]);
    expect(f.arm.radius).toBeCloseTo(0.044, 10);
    expect(f.arm.length).toBeCloseTo(0.1984, 10);
    expect(f.arm.shoulderX).toBeCloseTo(0.2066, 10);
    expect(f.arm.shoulderY).toBeCloseTo(0.0496, 10);
    expect(f.foot.radius).toBeCloseTo(0.076, 10);
    expect(f.foot.x).toBeCloseTo(0.1, 10);
    expect(f.foot.y).toBeCloseTo(0.0418, 10);
    expect(f.foot.scale).toEqual([1, 0.55, 1.35]);
  });

  it("has elemental's colours and finish", () => {
    expect(f.skin).toEqual({ color: '#f5ead6', roughness: 0.6 });
    expect(f.ink).toEqual({ color: '#11151c', roughness: 0.3 });
  });

  it("walks with elemental's motion values", () => {
    expect(c).toMatchObject({
      walkSpeed: 2.2,
      strideLength: 0.9,
      moveSpeed: 2.6,
      accelRate: 7,
      decelRate: 9,
      turnRate: 12,
      bobHeight: 0.035,
      armSwing: 0.7,
      maxLean: 0.25,
    });
  });
});

describe('updateMotion', () => {
  it('writes the pose, lean and squash in place', () => {
    const motion = createMotion();
    const pose = motion.pose;
    const gait = createGait();
    stepGait(gait, CONFIG.character.walkSpeed, 0.25, CONFIG.character);
    updateMotion(motion, gait, CONFIG.character, 0.1, 0.05);
    expect(motion.pose).toBe(pose);
    expect(motion.pose.bob).toBeGreaterThan(0);
    expect(motion).toMatchObject({ lean: 0.1, squash: 0.05 });
  });
});

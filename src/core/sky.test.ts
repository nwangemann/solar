import { describe, expect, it } from 'vitest';
import { SKY_DISTANCE, angularRadius, createStarfield, seededRandom, skyRadius } from './sky.ts';

describe('seededRandom', () => {
  it('repeats for a seed, differs between seeds, stays in [0, 1)', () => {
    const a = seededRandom(3);
    const b = seededRandom(3);
    const c = seededRandom(4);
    const xs = Array.from({ length: 1000 }, () => a());
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b()));
    expect(xs[0]).not.toBe(c());
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
  });
});

describe('createStarfield', () => {
  const { positions, colors } = createStarfield(4000, 1);

  it('puts every star on the unit sphere', () => {
    expect(positions.length).toBe(12000);
    for (let i = 0; i < 4000; i++) {
      const r = Math.hypot(positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!);
      expect(r).toBeCloseTo(1, 5);
    }
  });

  it('spreads them evenly (each hemisphere and octant gets its share)', () => {
    const octants = Array.from({ length: 8 }, () => 0);
    for (let i = 0; i < 4000; i++) {
      const o =
        (positions[i * 3]! > 0 ? 1 : 0) +
        (positions[i * 3 + 1]! > 0 ? 2 : 0) +
        (positions[i * 3 + 2]! > 0 ? 4 : 0);
      octants[o]!++;
    }
    for (const n of octants) expect(Math.abs(n - 500)).toBeLessThan(100);
  });

  it('makes most stars faint and a few bright', () => {
    const brightness = Array.from({ length: 4000 }, (_, i) =>
      Math.max(colors[i * 3]!, colors[i * 3 + 1]!, colors[i * 3 + 2]!),
    );
    const bright = brightness.filter((b) => b > 0.6).length;
    const faint = brightness.filter((b) => b < 0.3).length;
    expect(faint).toBeGreaterThan(2000);
    expect(bright).toBeGreaterThan(20);
    expect(bright).toBeLessThan(400);
    expect(Math.max(...brightness)).toBeLessThanOrEqual(1);
  });

  it('is the same sky every time', () => {
    expect(createStarfield(4000, 1).positions).toEqual(positions);
  });
});

describe('angularRadius and skyRadius', () => {
  it('gives the Moon about half a degree across from Earth', () => {
    const deg = (angularRadius(1737.4, 384_400) * 2 * 180) / Math.PI;
    expect(deg).toBeCloseTo(0.518, 2);
  });

  it('round-trips through the sky sphere', () => {
    const a = 0.01;
    expect(Math.asin(skyRadius(a) / SKY_DISTANCE)).toBeCloseTo(a, 12);
  });

  it('rejects impossible input', () => {
    expect(() => angularRadius(0, 10)).toThrow(RangeError);
    expect(() => angularRadius(10, 5)).toThrow(RangeError);
  });
});

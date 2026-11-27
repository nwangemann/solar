import { describe, expect, it } from 'vitest';
import {
  SCALE,
  compressDistance,
  compressPosition,
  expandDistance,
  systemRadius,
} from './scale.ts';

describe('compressed distances', () => {
  it('keeps the order and grows ever slower', () => {
    const au = [0.39, 0.72, 1, 1.52, 5.2, 9.5, 19.2, 30, 39.5];
    const d = au.map(compressDistance);
    for (let i = 1; i < d.length; i++) {
      expect(d[i]).toBeGreaterThan(d[i - 1]!);
      if (i > 1) expect(d[i]! / au[i]!).toBeLessThan(d[i - 1]! / au[i - 1]!);
    }
    expect(compressDistance(0)).toBe(0);
  });

  it('fits Pluto at its farthest within a hundred units', () => {
    expect(compressDistance(49.3)).toBeLessThan(100);
  });

  it('round-trips', () => {
    for (const au of [0.1, 1, 30]) expect(expandDistance(compressDistance(au))).toBeCloseTo(au, 12);
  });

  it('keeps directions', () => {
    const out = compressPosition({ x: 3, y: 0, z: 4 }, { x: 0, y: 0, z: 0 });
    expect(out.x / out.z).toBeCloseTo(0.75, 12);
    expect(Math.hypot(out.x, out.y, out.z)).toBeCloseTo(compressDistance(5), 12);
  });
});

describe('enlarged sizes', () => {
  it('draws Earth about 1 unit and keeps size order', () => {
    expect(systemRadius(6378)).toBeCloseTo(1, 1);
    expect(systemRadius(695_700)).toBeGreaterThan(systemRadius(71_492));
    expect(systemRadius(71_492)).toBeGreaterThan(systemRadius(6378));
  });

  it('puts the Moon clear of Earth', () => {
    expect(SCALE.moonDistance).toBeGreaterThan(systemRadius(6378) + systemRadius(1737));
  });
});

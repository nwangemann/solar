import { describe, expect, it } from 'vitest';
import {
  MOON,
  SUN_FROM_MOON,
  WORLD_RADIUS,
  direction,
  gravityOf,
  nameInSentence,
} from './worlds.ts';

const deg = (rad: number) => (rad * 180) / Math.PI;
const dot = (a: { x: number; y: number; z: number }, b: typeof a) =>
  a.x * b.x + a.y * b.y + a.z * b.z;

describe('the Moon', () => {
  it('shows Earth about 1.9° across, its true size from the Moon', () => {
    const earth = MOON.sky.find((b) => b.id === 'earth');
    expect(earth).toBeDefined();
    expect(deg(2 * earth!.angularRadius)).toBeCloseTo(1.9, 1);
  });

  it('shows the Sun about half a degree across', () => {
    expect(deg(2 * SUN_FROM_MOON.angularRadius)).toBeCloseTo(0.53, 2);
  });

  it('starts the figure with Earth 8° above its horizon', () => {
    const earth = MOON.sky[0]!.direction;
    const elevation = 90 - deg(Math.acos(dot(MOON.spawn.up, earth)));
    expect(elevation).toBeCloseTo(8, 9);
  });

  it('starts the figure in daylight', () => {
    expect(dot(MOON.spawn.up, MOON.sunDirection)).toBeGreaterThan(0.2);
  });

  it('uses unit directions', () => {
    for (const v of [MOON.spawn.up, MOON.sunDirection, ...MOON.sky.map((b) => b.direction)]) {
      expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 12);
    }
    expect(WORLD_RADIUS).toBeGreaterThan(0);
  });

  it('maps elevation and azimuth onto three’s axes', () => {
    expect(direction(90, 0).y).toBeCloseTo(1, 12);
    expect(direction(0, 90).z).toBeCloseTo(1, 12);
    expect(direction(0, 0).x).toBeCloseTo(1, 12);
  });
});

describe('names and gravity', () => {
  it('names bodies as a sentence needs', () => {
    expect(nameInSentence('moon')).toBe('the Moon');
    expect(nameInSentence('sun')).toBe('the Sun');
    expect(nameInSentence('mars')).toBe('Mars');
  });

  it('reads gravity from the data', () => {
    expect(gravityOf('moon')).toBe(1.6);
    expect(gravityOf('earth')).toBe(9.8);
  });
});

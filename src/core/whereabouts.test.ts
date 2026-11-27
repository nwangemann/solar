import { describe, expect, it } from 'vitest';
import { createSurface, moveOnSurface } from './sphere.ts';
import { place } from './worlds.ts';
import {
  bearingOf,
  checkDue,
  compassOf,
  createSettle,
  latitudeOf,
  regionOf,
  settle,
  whereabouts,
} from './whereabouts.ts';

const NORTH = { x: 0, y: 1, z: 0 };
const at = (lat: number, lon: number) => createSurface(6, place(lat, lon), NORTH);

describe('latitude from the spin axis', () => {
  it('reads the latitude a place was made with', () => {
    for (const lat of [-80, -35, 0, 10, 47, 89])
      expect(latitudeOf(place(lat, 123))).toBeCloseTo(lat, 9);
  });

  it('names the bands, north and south', () => {
    expect(regionOf(0)).toBe('near the equator');
    expect(regionOf(-14.9)).toBe('near the equator');
    expect(regionOf(15)).toBe('in the northern mid-latitudes');
    expect(regionOf(-40)).toBe('in the southern mid-latitudes');
    expect(regionOf(70)).toBe('in the far north');
    expect(regionOf(-85)).toBe('near the south pole');
    expect(regionOf(90)).toBe('near the north pole');
  });
});

describe('facing from the spin axis', () => {
  it('faces north along frameZ when the frame was made toward the pole', () => {
    for (const [lat, lon] of [
      [0, 0],
      [30, 90],
      [-50, -140],
    ] as const) {
      expect(bearingOf(at(lat, lon), 0)).toBeCloseTo(0, 6);
    }
  });

  it('turns anticlockwise seen from above for a positive heading: west, south, east', () => {
    // Facing +z with y up, +x is the figure's left: a heading of +90° faces frameX, west.
    const s = at(20, 40);
    const west = bearingOf(s, Math.PI / 2)!;
    const south = bearingOf(s, Math.PI)!;
    const east = bearingOf(s, -Math.PI / 2)!;
    expect([compassOf(east), compassOf(south), compassOf(west)]).toEqual(['east', 'south', 'west']);
  });

  it('agrees with walking: along a parallel the latitude holds, toward north it grows', () => {
    const s = at(0, 0);
    // Facing west (frameX) at the equator, a step along frameX stays on the equator.
    expect(compassOf(bearingOf(s, Math.PI / 2)!)).toBe('west');
    moveOnSurface(s, 0.5, 0);
    expect(latitudeOf(s.up)).toBeCloseTo(0, 6);
    // Facing north, a step forward gains latitude.
    const n = at(10, 0);
    moveOnSurface(n, 0, 0.5);
    expect(latitudeOf(n.up)).toBeGreaterThan(10);
  });

  it('rounds to eight points and wraps', () => {
    expect(compassOf(0)).toBe('north');
    expect(compassOf(44)).toBe('north-east');
    expect(compassOf(359)).toBe('north');
    expect(compassOf(225)).toBe('south-west');
  });

  it('has no facing at a pole', () => {
    expect(bearingOf(at(89.5, 0), 0)).toBeNull();
  });
});

describe('the status line', () => {
  it('says the world, the region and the facing', () => {
    expect(whereabouts('Mars', at(-5, -70), 0)).toBe('On Mars, near the equator, facing north');
    expect(whereabouts('the Moon', at(-40, 10), Math.PI)).toBe(
      'On the Moon, in the southern mid-latitudes, facing south',
    );
    expect(whereabouts('Pluto', at(89.9, 0), 0)).toBe('On Pluto, near the north pole');
  });
});

describe('settling the line', () => {
  it('shows the first text at once and a new one only after it holds', () => {
    const s = createSettle();
    expect(settle(s, 'a', 0, 1)).toBe('a');
    expect(settle(s, 'a', 0.5, 1)).toBeNull();
    expect(settle(s, 'b', 1, 1)).toBeNull();
    expect(settle(s, 'c', 1.5, 1)).toBeNull();
    expect(settle(s, 'c', 2.4, 1)).toBeNull();
    expect(settle(s, 'c', 2.5, 1)).toBe('c');
    expect(settle(s, 'c', 9, 1)).toBeNull();
  });

  it('checks on a beat', () => {
    const s = createSettle();
    expect(checkDue(s, 0, 0.25)).toBe(true);
    expect(checkDue(s, 0.1, 0.25)).toBe(false);
    expect(checkDue(s, 0.25, 0.25)).toBe(true);
  });
});

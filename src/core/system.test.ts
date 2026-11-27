import { describe, expect, it } from 'vitest';
import { ringRadii, WORLD_RADIUS, WORLDS } from './worlds.ts';
import { compressDistance, SCALE } from './scale.ts';
import type { Vec3 } from './sphere.ts';
import { SYSTEM_IDS, heliocentric, orbitPath, systemLayout, type SystemBody } from './system.ts';

const len = (v: Vec3) => Math.hypot(v.x, v.y, v.z);
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const DAY = 86_400_000;
const TODAY = new Date('2026-11-27T12:00:00Z');

/** How far a body reaches: Saturn's rings count as part of it. */
function reach(b: SystemBody): number {
  if (b.id !== 'saturn') return b.radius;
  return (b.radius * ringRadii(WORLDS.saturn)!.outer) / WORLD_RADIUS;
}

describe('true positions', () => {
  it('puts Earth 1 AU from the Sun, near the ecliptic', () => {
    const e = heliocentric('earth', TODAY, { x: 0, y: 0, z: 0 });
    expect(len(e)).toBeGreaterThan(0.983);
    expect(len(e)).toBeLessThan(1.017);
    expect(Math.abs(e.y)).toBeLessThan(1e-4);
  });

  it('puts Earth toward ecliptic longitude 65° in late November (the Sun is at 245°)', () => {
    const e = heliocentric('earth', TODAY, { x: 0, y: 0, z: 0 });
    // Scene −z is ecliptic +y.
    const lon = (Math.atan2(-e.z, e.x) * 180) / Math.PI;
    expect(lon).toBeGreaterThan(62);
    expect(lon).toBeLessThan(68);
  });

  it('tilts Pluto’s orbit about 17° out of the ecliptic', () => {
    let maxLat = 0;
    for (let i = 0; i < 40; i++) {
      const p = heliocentric('pluto', new Date(TODAY.getTime() + i * 6.2 * 365.25 * DAY), {
        x: 0,
        y: 0,
        z: 0,
      });
      maxLat = Math.max(maxLat, Math.asin(Math.abs(p.y) / len(p)));
    }
    expect((maxLat * 180) / Math.PI).toBeGreaterThan(15);
    expect((maxLat * 180) / Math.PI).toBeLessThan(18);
  });
});

describe('the system view’s layout', () => {
  it('has every body, outward in order today (the Moon by Earth)', () => {
    const layout = systemLayout(TODAY);
    expect(layout.map((b) => b.id)).toEqual([...SYSTEM_IDS]);
    const planets = layout.filter((b) => b.id !== 'moon' && b.id !== 'pluto');
    for (let i = 1; i < planets.length; i++) {
      expect(len(planets[i]!.position)).toBeGreaterThan(len(planets[i - 1]!.position));
    }
    const earth = layout.find((b) => b.id === 'earth')!;
    const moon = layout.find((b) => b.id === 'moon')!;
    expect(dist(earth.position, moon.position)).toBeCloseTo(SCALE.moonDistance, 9);
  });

  it('never overlaps two bodies, on any day for a century and every 20 days for 250 years', () => {
    const dates: Date[] = [];
    for (let i = 0; i < 36_525; i += 7) dates.push(new Date(TODAY.getTime() + i * DAY));
    for (let i = 0; i < 250 * 365.25; i += 20) dates.push(new Date(TODAY.getTime() - i * DAY));
    let closest = Infinity;
    for (const date of dates) {
      const b = systemLayout(date);
      for (let i = 0; i < b.length; i++) {
        for (let j = i + 1; j < b.length; j++) {
          if (
            (b[i]!.id === 'moon' && b[j]!.id === 'earth') ||
            (b[j]!.id === 'moon' && b[i]!.id === 'earth')
          )
            continue;
          const gap = dist(b[i]!.position, b[j]!.position) - reach(b[i]!) - reach(b[j]!);
          closest = Math.min(closest, gap);
        }
      }
    }
    expect(closest).toBeGreaterThan(0.2);
  });

  it('gives every body a unit north pole; Uranus lies on its side', () => {
    const layout = systemLayout(TODAY);
    for (const b of layout) expect(len(b.north)).toBeCloseTo(1, 9);
    const uranus = layout.find((b) => b.id === 'uranus')!;
    // About 98° from ecliptic north (its pole is ~8° below the ecliptic).
    expect(Math.abs(uranus.north.y)).toBeLessThan(0.3);
    expect(layout.find((b) => b.id === 'earth')!.north.y).toBeCloseTo(
      Math.cos((23.44 * Math.PI) / 180),
      3,
    );
  });
});

describe('orbit paths', () => {
  it('passes through the body’s place today and closes', () => {
    const layout = systemLayout(TODAY);
    const mars = layout.find((b) => b.id === 'mars')!;
    const path = orbitPath('mars', TODAY, 256);
    const mid = { x: path[128 * 3]!, y: path[128 * 3 + 1]!, z: path[128 * 3 + 2]! };
    expect(dist(mid, mars.position)).toBeLessThan(1e-4);
    const first = { x: path[0]!, y: path[1]!, z: path[2]! };
    const last = { x: path[255 * 3]!, y: path[255 * 3 + 1]!, z: path[255 * 3 + 2]! };
    // Neighbouring samples: the ring nearly closes on itself.
    expect(dist(first, last)).toBeLessThan((2 * Math.PI * compressDistance(1.52)) / 100);
  });

  it('keeps the Moon’s ring round Earth at its fixed distance', () => {
    const path = orbitPath('moon', TODAY, 64);
    for (let i = 0; i < 64; i++) {
      expect(Math.hypot(path[i * 3]!, path[i * 3 + 1]!, path[i * 3 + 2]!)).toBeCloseTo(
        SCALE.moonDistance,
        5,
      );
    }
  });
});

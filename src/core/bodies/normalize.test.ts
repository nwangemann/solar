import { describe, expect, it } from 'vitest';
import { FIXTURES } from './fixtures.ts';
import { buildBodies, crossCheck } from './normalize.ts';
import {
  groupDiscoveries,
  parseHorizonsPhysical,
  parsePlanetSheet,
  parseSunSheet,
} from './sources.ts';

const bodies = buildBodies({
  planets: parsePlanetSheet(FIXTURES.planets),
  sun: parseSunSheet(FIXTURES.sun),
  discoveries: groupDiscoveries(FIXTURES.wikidata),
});
const byId = new Map(bodies.map((b) => [b.id, b]));
const horizons = new Map(
  [...FIXTURES.horizons].map(([id, text]) => [id, parseHorizonsPhysical(text)]),
);

describe('buildBodies', () => {
  it('builds the eleven bodies in order outward', () => {
    expect(bodies.map((b) => b.id)).toEqual([
      'sun',
      'mercury',
      'venus',
      'earth',
      'moon',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
      'pluto',
    ]);
  });

  it('keeps the fact-sheet values and their signs', () => {
    expect(byId.get('earth')?.gravityMS2).toBe(9.8);
    expect(byId.get('jupiter')?.massE24Kg).toBe(1898);
    // Venus, Uranus and Pluto spin backwards.
    expect(byId.get('venus')?.rotationPeriodH).toBeLessThan(0);
    expect(byId.get('uranus')?.rotationPeriodH).toBeLessThan(0);
    expect(byId.get('venus')?.dayLengthH).toBe(2802);
  });

  it("gives the Moon Earth's orbit, not the Sun's", () => {
    const moon = byId.get('moon');
    expect(moon?.parent).toBe('earth');
    expect(moon?.orbit?.distanceE6Km).toBe(0.384);
    expect(moon?.orbit?.periodDays).toBe(27.3);
  });

  it('leaves the giants without a surface pressure', () => {
    for (const id of ['jupiter', 'saturn', 'uranus', 'neptune'])
      expect(byId.get(id)?.surfacePressureBar).toBeNull();
    expect(byId.get('venus')?.surfacePressureBar).toBe(92);
  });

  it('builds the Sun from its own sheet', () => {
    const sun = byId.get('sun');
    expect(sun?.diameterKm).toBe(1_391_400);
    expect(sun?.meanTemperatureC).toBe(5499);
    expect(sun?.orbit).toBeNull();
    expect(sun?.moons).toBeNull();
  });

  it('records discoveries only for bodies found with a telescope', () => {
    expect(byId.get('uranus')?.discovery).toEqual({
      year: 1781,
      discoverers: ['William Herschel'],
    });
    expect(byId.get('mars')?.discovery).toBeNull();
    expect(byId.get('earth')?.discovery).toBeNull();
  });
});

describe('crossCheck', () => {
  it('finds the fact sheets and Horizons in agreement', () => {
    expect(crossCheck(bodies, horizons)).toEqual([]);
  });

  it('reports a body that disagrees', () => {
    const wrong = bodies.map((b) => (b.id === 'mars' ? { ...b, densityKgM3: 4200 } : b));
    expect(crossCheck(wrong, horizons)).toEqual(['Mars: density differs from Horizons by 6.8 %']);
  });
});

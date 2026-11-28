import { describe, expect, it } from 'vitest';
import { WORLD_IDS } from './worlds.ts';
import {
  formatGravity,
  formatNumber,
  gravityComparison,
  gravityLine,
  kindLine,
  listOf,
  ordinal,
  overviewFacts,
  propertyGroups,
  rankLine,
  referenceWorld,
  sourcesOf,
} from './worldFacts.ts';

describe('rankLine', () => {
  it('gives each world one line, from the data', () => {
    expect(Object.fromEntries(WORLD_IDS.map((id) => [id, rankLine(id, WORLD_IDS)]))).toEqual({
      mercury: 'Smallest planet',
      venus: 'Hottest planet',
      earth: 'Densest planet',
      moon: "Earth's only moon",
      mars: '2nd smallest planet',
      jupiter: 'Largest planet',
      saturn: 'Least dense planet',
      uranus: '2nd farthest planet from the Sun',
      neptune: 'Farthest planet from the Sun',
      pluto: 'Smallest of the 10 worlds you can visit',
    });
  });

  it('ranks among the planets only when the world is one', () => {
    // Without the other planets, Mars leads the scope it is given.
    expect(rankLine('mars', ['mars', 'jupiter'])).toBe('Smallest planet');
  });
});

describe('kindLine', () => {
  it('places planets by distance from the Sun', () => {
    expect(kindLine('mercury', WORLD_IDS)).toBe('Planet, 1st from the Sun');
    expect(kindLine('mars', WORLD_IDS)).toBe('Planet, 4th from the Sun');
    expect(kindLine('neptune', WORLD_IDS)).toBe('Planet, 8th from the Sun');
    expect(kindLine('moon', WORLD_IDS)).toBe('Moon of Earth');
    expect(kindLine('pluto', WORLD_IDS)).toBe('Dwarf planet');
  });
});

describe('comparison with the last world', () => {
  it('uses the last world, else Earth, and on Earth the Moon', () => {
    expect(referenceWorld('mars', 'moon')).toBe('moon');
    expect(referenceWorld('mars', null)).toBe('earth');
    expect(referenceWorld('mars', 'mars')).toBe('earth');
    expect(referenceWorld('earth', null)).toBe('moon');
  });

  it('reads as a gravity ratio', () => {
    // 3.7 / 9.8 m/s².
    expect(gravityComparison('mars', 'earth')).toBe('Gravity 0.38× Earth');
    expect(gravityComparison('earth', 'moon')).toBe('Gravity 6.1× the Moon');
    // Saturn 9.0 and Earth 9.8: 0.92, not the same; Earth and itself are.
    expect(gravityComparison('saturn', 'earth')).toBe('Gravity 0.92× Earth');
    expect(gravityComparison('earth', 'earth')).toBe('Gravity about the same as Earth');
  });

  it('calls Earth the yardstick before any trip, and compares after one', () => {
    expect(gravityLine('earth', null)).toBe('Gravity 9.8 m/s², the yardstick for other worlds');
    expect(gravityLine('earth', 'moon')).toBe('Gravity 6.1× the Moon');
    expect(gravityLine('mars', null)).toBe('Gravity 0.38× Earth');
    expect(gravityLine('mars', 'jupiter')).toBe(gravityComparison('mars', 'jupiter'));
  });
});

describe('facts', () => {
  it('give every value a unit', () => {
    const unitless = new Set([
      'Eccentricity',
      'Ring system',
      'Global magnetic field',
      'Discovered',
      'By',
    ]);
    for (const id of WORLD_IDS) {
      const facts = [...overviewFacts(id), ...propertyGroups(id).flatMap((g) => g.facts)];
      for (const f of facts) {
        if (unitless.has(f.label) || f.label === 'Moons' || !/\d/.test(f.value)) continue;
        expect(f.value, `${id} ${f.label}`).toMatch(
          /(km|kg|m\/s²|km\/s|hours|days|°|°C|bar|kg\/m³)$/,
        );
      }
      expect(facts.every((f) => f.source)).toBe(true);
    }
  });

  it('read the data for Mars as the fact sheet prints it', () => {
    const o = Object.fromEntries(overviewFacts('mars').map((f) => [f.label, f]));
    expect(o['Diameter']?.value).toBe('6,792 km');
    expect(o['Surface gravity']?.value).toBe('3.7 m/s²');
    expect(o['Year']?.value).toBe('687 Earth days');
    expect(o['Distance from the Sun']).toMatchObject({
      value: '228 million km',
      note: '1.52 AU, mean',
    });
    expect(o['Mean temperature']?.value).toBe('−65 °C');
  });

  it('say where the giants are measured and that they have no surface', () => {
    const facts = propertyGroups('jupiter').flatMap((g) => g.facts);
    expect(facts.find((f) => f.label === 'Surface gravity')?.note).toBe('at the 1-bar level');
    expect(facts.find((f) => f.label === 'Surface pressure')?.value).toBe('No solid surface');
  });

  it('measure the Moon from Earth, in thousands of km', () => {
    const groups = propertyGroups('moon');
    const orbit = groups.find((g) => g.title === 'Orbit of Earth');
    expect(orbit?.facts.map((f) => f.value)).toContain('363 thousand km');
    expect(overviewFacts('moon').find((f) => f.label === 'Moons')?.value).toBe('None');
  });

  it('mark backward spin and long days in Earth days', () => {
    const spin = propertyGroups('venus').find((g) => g.title === 'Spin')?.facts ?? [];
    expect(spin[0]).toMatchObject({
      label: 'Rotation period',
      value: '5,832.5 hours',
      note: 'sidereal, spins backwards, 243 Earth days',
    });
  });

  it('cite Wikidata only for discovery', () => {
    expect(sourcesOf(propertyGroups('earth'))).toEqual(['nssdca']);
    const neptune = propertyGroups('neptune');
    expect(sourcesOf(neptune)).toEqual(['nssdca', 'wikidata']);
    expect(neptune.at(-1)?.facts.every((f) => f.source === 'wikidata')).toBe(true);
  });
});

describe('formatting', () => {
  it('writes numbers, ordinals and lists in English', () => {
    expect(formatNumber(-65)).toBe('−65');
    expect(formatNumber(0.00001)).toBe('0.00001');
    expect(formatNumber(142984)).toBe('142,984');
    expect([1, 2, 3, 4, 11, 12, 13, 22].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '22nd',
    ]);
    expect(listOf(['A'])).toBe('A');
    expect(listOf(['A', 'B'])).toBe('A and B');
    expect(listOf(['A', 'B', 'C'])).toBe('A, B and C');
  });

  it("prints gravity to the fact sheets' one decimal", () => {
    expect(formatGravity(9)).toBe('9.0');
    expect(formatGravity(11)).toBe('11.0');
    expect(formatGravity(0.6)).toBe('0.6');
    expect(formatGravity(274)).toBe('274.0');
  });
});

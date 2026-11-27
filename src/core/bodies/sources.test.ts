import { describe, expect, it } from 'vitest';
import { FIXTURES } from './fixtures.ts';
import {
  cellText,
  factFlag,
  factNumber,
  groupDiscoveries,
  parseHorizonsPhysical,
  parsePlanetSheet,
  parseSunSheet,
  rowsByLabel,
} from './sources.ts';

describe('fact-sheet cells', () => {
  it('reads numbers as the sheets print them', () => {
    expect(factNumber('12,104')).toBe(12104);
    expect(factNumber('1,988,400.')).toBe(1988400);
    expect(factNumber('0.384*')).toBe(0.384);
    expect(factNumber('-5832.5')).toBe(-5832.5);
    expect(factNumber('Unknown*')).toBeNull();
    expect(() => factNumber('')).toThrow();
    expect(() => factNumber('n/a')).toThrow();
  });

  it('reads yes and no', () => {
    expect(factFlag('Yes')).toBe(true);
    expect(factFlag('No')).toBe(false);
    expect(factFlag('Unknown')).toBeNull();
    expect(() => factFlag('Maybe')).toThrow();
  });

  it('keeps superscripts readable', () => {
    expect(cellText('<b>Mass</b> (10<sup>24</sup>kg)&nbsp;')).toBe('Mass (10^24kg)');
  });

  it('fails on a missing row instead of guessing', () => {
    expect(() => rowsByLabel([['Mass (kg)', '1']], ['Diameter (km)'])).toThrow(/Diameter/);
  });
});

describe('NSSDCA sheets', () => {
  it('reads every column of the planetary table', () => {
    const sheet = parsePlanetSheet(FIXTURES.planets);
    expect([...sheet.keys()]).toEqual([
      'MERCURY',
      'VENUS',
      'EARTH',
      'MOON',
      'MARS',
      'JUPITER',
      'SATURN',
      'URANUS',
      'NEPTUNE',
      'PLUTO',
    ]);
    expect(sheet.get('MARS')?.get('Gravity (m/s^2)')).toBe('3.7');
    expect(sheet.get('SATURN')?.get('Ring System?')).toBe('Yes');
  });

  it('reads the Sun sheet, including the temperature in its text', () => {
    const sun = parseSunSheet(FIXTURES.sun);
    expect(sun.rows.get('Volumetric mean radius (km)')).toBe('695,700.');
    expect(sun.effectiveTemperatureK).toBe(5772);
  });
});

describe('JPL Horizons', () => {
  it('reads radius and density from every body, whatever its layout', () => {
    expect(FIXTURES.horizons.size).toBe(11);
    expect(parseHorizonsPhysical(FIXTURES.horizons.get(499) ?? '')).toEqual({
      meanRadiusKm: 3389.92,
      densityGCm3: 3.933,
    });
    // The Moon's block also lists its crust density; the bulk density comes first.
    expect(parseHorizonsPhysical(FIXTURES.horizons.get(301) ?? '').densityGCm3).toBe(3.3437);
    expect(parseHorizonsPhysical(FIXTURES.horizons.get(999) ?? '').densityGCm3).toBe(1.86);
  });
});

describe('Wikidata discoveries', () => {
  it('groups discoverers and skips unknown-value placeholders', () => {
    const d = groupDiscoveries(FIXTURES.wikidata);
    expect(d.get('Q339')).toEqual({ year: 1930, discoverers: ['Clyde Tombaugh'] });
    expect(d.get('Q332')?.year).toBe(1846);
    expect(d.get('Q332')?.discoverers).toContain('Urbain Le Verrier');
    // Mercury's discoverer is "unknown value" in Wikidata, and Earth has no discovery.
    expect(d.has('Q308')).toBe(false);
    expect(d.has('Q2')).toBe(false);
  });
});

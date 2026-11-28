import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUERY,
  ROWS,
  countLine,
  explore,
  WORLDS_OUTWARD,
  matchRank,
  neighbourWorld,
  reading,
  readingNote,
  type Query,
} from './explore.ts';

const ids = (q: Partial<Query>) => explore({ ...DEFAULT_QUERY, ...q }).map((r) => r.id);
const row = (id: string) => ROWS.find((r) => r.id === id)!;

describe('rows', () => {
  it('has every body, outward from the Sun', () => {
    expect(ROWS.map((r) => r.id)).toEqual([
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

  it('gives the Moon Earth’s distance from the Sun, and the Sun none', () => {
    expect(row('moon').distance).toBe(row('earth').distance);
    expect(row('moon').kindLabel).toBe('Moon of Earth');
    expect(row('sun').distance).toBeNull();
    expect(row('sun').day).toBeNull();
  });

  it('counts day length forward, even where the world spins backwards', () => {
    expect(row('venus').day).toBe(2802);
    expect(row('uranus').day).toBe(17.2);
  });
});

describe('search', () => {
  it('matches a name from its start, any case', () => {
    expect(ids({ text: 'ma' })).toEqual(['mars']);
    expect(ids({ text: 'NEP' })).toEqual(['neptune']);
  });

  it('matches kinds and parents word by word', () => {
    expect(ids({ text: 'dwarf' })).toEqual(['pluto']);
    expect(ids({ text: 'moon of earth' })).toEqual(['moon']);
    expect(ids({ text: 'star' })).toEqual(['sun']);
  });

  it('puts name matches before kind matches', () => {
    // "p" starts Pluto's name; every planet matches by kind after it.
    const found = ids({ text: 'p' });
    expect(found[0]).toBe('pluto');
    expect(found).toContain('mercury');
    expect(found).not.toContain('moon');
  });

  it('matches a NAIF ID exactly', () => {
    expect(matchRank(row('mars'), '499')).toBe(1);
    expect(ids({ text: '499' })).toEqual(['mars']);
  });

  it('finds nothing for nonsense', () => {
    expect(ids({ text: 'zz' })).toEqual([]);
  });
});

describe('filter and sort', () => {
  it('filters by type', () => {
    expect(ids({ kind: 'moon' })).toEqual(['moon']);
    expect(ids({ kind: 'planet' })).toHaveLength(8);
  });

  it('sorts by gravity, ties outward from the Sun', () => {
    expect(ids({ sort: 'gravity' }).slice(0, 4)).toEqual(['pluto', 'moon', 'mercury', 'mars']);
    expect(ids({ sort: 'gravity', direction: 'down' }).slice(0, 2)).toEqual(['sun', 'jupiter']);
  });

  it('sorts by size, distance and day, with no value last either way', () => {
    expect(ids({ sort: 'size', direction: 'down' })[0]).toBe('sun');
    expect(ids({ sort: 'distance' }).at(-1)).toBe('sun');
    expect(ids({ sort: 'distance', direction: 'down' }).at(-1)).toBe('sun');
    expect(ids({ sort: 'day' })[0]).toBe('jupiter');
    expect(ids({ sort: 'day', direction: 'down' })[0]).toBe('mercury');
  });

  it('sorts by name', () => {
    expect(ids({ sort: 'name' }).slice(0, 3)).toEqual(['earth', 'jupiter', 'mars']);
  });

  it('shows what is less or more than Earth for the sorted property', () => {
    expect(ids({ sort: 'gravity', compared: 'more' })).toEqual(['neptune', 'jupiter', 'sun']);
    expect(ids({ sort: 'distance', compared: 'less' })).toEqual(['mercury', 'venus']);
    expect(ids({ sort: 'day', compared: 'more', kind: 'planet' })).toEqual([
      'mars',
      'venus',
      'mercury',
    ]);
  });

  it('ignores the comparison when sorting by name or order', () => {
    expect(ids({ compared: 'less' })).toHaveLength(ROWS.length);
  });
});

describe('wording', () => {
  it('reads values with their units', () => {
    expect(reading(row('mars'), 'gravity')).toBe('3.7 m/s²');
    expect(reading(row('saturn'), 'gravity')).toBe('9.0 m/s²');
    expect(reading(row('jupiter'), 'size')).toBe('142,984 km');
    expect(reading(row('earth'), 'distance')).toBe('149.6 million km');
    expect(reading(row('sun'), 'day')).toBe('—');
  });

  it('says why a value is missing or borrowed', () => {
    expect(readingNote(row('moon'), 'distance')).toBe('with Earth');
    expect(readingNote(row('sun'), 'distance')).toBe('the centre of the system');
    expect(readingNote(row('mars'), 'gravity')).toBeNull();
  });

  it('counts what is shown', () => {
    expect(countLine(11)).toBe('All 11 bodies');
    expect(countLine(3)).toBe('3 of 11 bodies');
    expect(countLine(0)).toBe('No body matches');
  });
});

describe('neighbourWorld', () => {
  it('steps through the walkable worlds by distance from the Sun, the Moon after Earth', () => {
    expect(WORLDS_OUTWARD).toEqual([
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

  it('goes outward with ] and inward with [, wrapping at the ends', () => {
    expect(neighbourWorld('earth', 1)).toBe('moon');
    expect(neighbourWorld('moon', 1)).toBe('mars');
    expect(neighbourWorld('earth', -1)).toBe('venus');
    expect(neighbourWorld('pluto', 1)).toBe('mercury');
    expect(neighbourWorld('mercury', -1)).toBe('pluto');
  });
});

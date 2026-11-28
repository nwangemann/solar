import { BODIES, bodyById, type Body, type BodyId } from './bodies/index.ts';
import { formatGravity, formatNumber } from './worldFacts.ts';
import { isWorldId, type WorldId } from './worlds.ts';

/**
 * The explorer and the list view (ADR 11): every body as a row of the properties people
 * compare, a search over names and kinds, a filter by type and by how a property compares
 * with Earth's, and a sort by any of them. Pure, so the order and the wording are unit-tested.
 */

export type Kind = Body['kind'];

/** Properties the explorer sorts and filters by, besides the order outward from the Sun. */
export type Property = 'gravity' | 'size' | 'distance' | 'day';
export type SortKey = 'order' | 'name' | Property;
export type Direction = 'up' | 'down';
/** Shown relative to Earth's value of the sorted property. */
export type Compared = 'any' | 'less' | 'more';

export interface Row {
  id: BodyId;
  name: string;
  kind: Kind;
  /** "Planet", "Moon of Earth". */
  kindLabel: string;
  /** Outward from the Sun, the Moon after Earth: the data's order. */
  order: number;
  gravity: number;
  size: number;
  /** Mean distance from the Sun, 10⁶ km; the Moon's is Earth's; null for the Sun. */
  distance: number | null;
  /** Sunrise to sunrise, hours; null for the Sun. */
  day: number | null;
  moons: number | null;
}

export interface Query {
  text: string;
  kind: Kind | 'all';
  sort: SortKey;
  direction: Direction;
  compared: Compared;
}

export const DEFAULT_QUERY: Query = {
  text: '',
  kind: 'all',
  sort: 'order',
  direction: 'up',
  compared: 'any',
};

export const KIND_NAMES: Readonly<Record<Kind, string>> = {
  star: 'Star',
  planet: 'Planet',
  'dwarf-planet': 'Dwarf planet',
  moon: 'Moon',
};

/** Each property's name, unit, column heading and the words for less or more than Earth. */
export const PROPERTIES: Readonly<
  Record<Property, { name: string; unit: string; heading: string; less: string; more: string }>
> = {
  gravity: {
    name: 'Gravity',
    unit: 'm/s²',
    heading: 'Surface gravity',
    less: 'Weaker gravity than Earth',
    more: 'Stronger gravity than Earth',
  },
  size: {
    name: 'Size',
    unit: 'km',
    heading: 'Diameter',
    less: 'Smaller than Earth',
    more: 'Larger than Earth',
  },
  distance: {
    name: 'Distance from the Sun',
    unit: 'million km',
    heading: 'Distance from the Sun',
    less: 'Closer to the Sun than Earth',
    more: 'Farther from the Sun than Earth',
  },
  day: {
    name: 'Length of day',
    unit: 'hours',
    heading: 'Length of day',
    less: 'Shorter day than Earth',
    more: 'Longer day than Earth',
  },
};

export const isProperty = (k: SortKey): k is Property => k in PROPERTIES;

function rowOf(b: Body, order: number): Row {
  const parent = b.parent && b.parent !== 'sun' ? bodyById(b.parent as BodyId) : undefined;
  const fromSun = parent ? parent.orbit : b.orbit;
  return {
    id: b.id as BodyId,
    name: b.name,
    kind: b.kind,
    kindLabel: parent ? `Moon of ${parent.name}` : KIND_NAMES[b.kind],
    order,
    gravity: b.gravityMS2,
    size: b.diameterKm,
    distance: fromSun ? fromSun.distanceE6Km : null,
    day: b.dayLengthH === null ? null : Math.abs(b.dayLengthH),
    moons: b.moons,
  };
}

/** Every body, outward from the Sun. */
export const ROWS: readonly Row[] = BODIES.map(rowOf);

const EARTH = ROWS.find((r) => r.id === 'earth')!;

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * How well a row matches the search: 0 when its name starts with the text, 1 when every word
 * typed starts a word of its name or kind ("dwarf", "moon of earth"), or names its NAIF ID;
 * null when it does not match. An empty search matches everything equally.
 */
export function matchRank(row: Row, text: string): number | null {
  const typed = words(text);
  if (typed.length === 0) return 0;
  const name = words(row.name).join(' ');
  if (name.startsWith(typed.join(' '))) return 0;
  const naif = String(bodyById(row.id)?.naifId ?? '');
  if (typed.length === 1 && typed[0] === naif) return 1;
  const hay = words(`${row.name} ${row.kindLabel}`);
  return typed.every((t) => hay.some((w) => w.startsWith(t))) ? 1 : null;
}

function value(row: Row, key: SortKey): number | string | null {
  return key === 'order' ? row.order : key === 'name' ? row.name : row[key];
}

/** True when a row passes the type filter and the comparison with Earth. */
function passes(row: Row, q: Query): boolean {
  if (q.kind !== 'all' && row.kind !== q.kind) return false;
  if (q.compared === 'any' || !isProperty(q.sort)) return true;
  const v = row[q.sort];
  const earth = EARTH[q.sort]!;
  return v !== null && (q.compared === 'less' ? v < earth : v > earth);
}

/**
 * The rows a query shows: matching the search, the type and the comparison with Earth; best
 * matches first, then by the sort key (rows without a value last, ties outward from the Sun).
 */
export function explore(q: Query, rows: readonly Row[] = ROWS): Row[] {
  const sign = q.direction === 'up' ? 1 : -1;
  return rows
    .map((row) => ({ row, rank: matchRank(row, q.text) }))
    .filter((m): m is { row: Row; rank: number } => m.rank !== null && passes(m.row, q))
    .toSorted((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      const x = value(a.row, q.sort);
      const y = value(b.row, q.sort);
      if (x === null || y === null)
        return x === y ? a.row.order - b.row.order : x === null ? 1 : -1;
      const c = typeof x === 'string' ? x.localeCompare(y as string) : x - (y as number);
      return c === 0 ? a.row.order - b.row.order : sign * c;
    })
    .map((m) => m.row);
}

/** A property's reading with its unit ("3.7 m/s²"), or "—" where it does not apply. */
export function reading(row: Row, p: Property): string {
  const v = row[p];
  if (v === null) return '—';
  return `${p === 'gravity' ? formatGravity(v) : formatNumber(v)} ${PROPERTIES[p].unit}`;
}

/** Why a property has no reading, or a note on how it was taken; null when none is needed. */
export function readingNote(row: Row, p: Property): string | null {
  if (p === 'distance') {
    if (row.distance === null) return 'the centre of the system';
    if (row.kind === 'moon') return `with ${row.kindLabel.replace('Moon of ', '')}`;
  }
  if (p === 'day' && row.day === null) return 'no surface to have a day on';
  return null;
}

/** The status line under the results: "3 of 11 bodies", "No body matches". */
export function countLine(shown: number, total = ROWS.length): string {
  if (shown === 0) return 'No body matches';
  return shown === total
    ? `All ${String(total)} bodies`
    : `${String(shown)} of ${String(total)} bodies`;
}

/**
 * Every world that can be walked, by distance from the Sun (the Moon with Earth, just after it):
 * the order `[` and `]` step through. The Sun has no ground, so it is left out.
 */
export const WORLDS_OUTWARD: readonly WorldId[] = ROWS.filter((r) => isWorldId(r.id))
  .toSorted((a, b) => (a.distance ?? 0) - (b.distance ?? 0) || a.order - b.order)
  .map((r) => r.id as WorldId);

/** The next (`step` 1) or previous (−1) world outward from `here`, wrapping round at the ends. */
export function neighbourWorld(here: WorldId, step: 1 | -1): WorldId {
  const n = WORLDS_OUTWARD.length;
  const i = WORLDS_OUTWARD.indexOf(here);
  return WORLDS_OUTWARD[(((i + step) % n) + n) % n]!;
}

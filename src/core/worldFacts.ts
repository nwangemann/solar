import { bodyById, type Body, type BodyId } from './bodies/index.ts';
import { compareWith } from './compare.ts';
import { nameInSentence } from './worlds.ts';

/**
 * What the world panel says about a world, as text: one ranked line ("Largest planet"), the
 * comparison with the last world ("Gravity 0.38× Earth"), the overview and the properties with
 * their units and sources. Pure, so the wording and the choices are unit-tested.
 */

export type SourceId = 'nssdca' | 'wikidata';

export const SOURCES: Readonly<Record<SourceId, { name: string; url: string }>> = {
  nssdca: {
    name: 'NASA NSSDCA Planetary Fact Sheet',
    url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/',
  },
  wikidata: { name: 'Wikidata', url: 'https://www.wikidata.org/' },
};

export interface Fact {
  label: string;
  value: string;
  note?: string;
  source: SourceId;
}

export interface FactGroup {
  title: string;
  facts: Fact[];
}

/** One astronomical unit, 10⁶ km (IAU 2012). */
export const AU_E6_KM = 149.597_870_7;
/** Hours in an Earth day and days in a Julian year, for the converted readings. */
const HOURS_PER_DAY = 24;
const DAYS_PER_YEAR = 365.25;

const NUMBER = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 6 });
const ROUGH = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 3 });

/** A value as the source prints it (no more precision), with a true minus sign. */
export function formatNumber(n: number): string {
  return NUMBER.format(n).replace('-', '−');
}

const ONE_DECIMAL = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Surface gravity as the fact sheets print it, to one decimal ("9.0" for Saturn, not "9"). */
export function formatGravity(g: number): string {
  return ONE_DECIMAL.format(g);
}

/** 10⁶ km as thousands of km, without float noise (0.363 × 1000). */
const thousands = (e6: number) => Math.round(e6 * 1e6) / 1e3;

/** A converted reading, at three significant figures. */
function rough(n: number): string {
  return ROUGH.format(n);
}

// ---------------------------------------------------------------------------------------------
// The ranked line

/** Properties ranked, in the order they are tried: the first lead found is the line. */
const RANKED = [
  { key: 'diameter', most: 'largest', least: 'smallest', tail: '' },
  {
    key: 'distance',
    most: 'farthest',
    least: 'closest',
    tail: ' to the Sun',
    mostTail: ' from the Sun',
  },
  { key: 'temperature', most: 'hottest', least: 'coldest', tail: '' },
  { key: 'density', most: 'densest', least: 'least dense', tail: '' },
  { key: 'moons', most: 'most moons', least: null, tail: '' },
] as const;
type RankKey = (typeof RANKED)[number]['key'];

function rankValue(b: Body, key: RankKey): number | null {
  switch (key) {
    case 'diameter':
      return b.diameterKm;
    // Only orbits of the Sun rank by distance (the Moon's is Earth's).
    case 'distance':
      return b.parent === 'sun' && b.orbit ? b.orbit.distanceE6Km : null;
    case 'temperature':
      return b.meanTemperatureC;
    case 'density':
      return b.densityKgM3;
    case 'moons':
      return b.moons;
  }
}

/** "1st", "2nd", "3rd", "11th", "22nd". */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (['st', 'nd', 'rd'][(n % 10) - 1] ?? 'th');
  return `${String(n)}${suffix}`;
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** 1 + how many in `scope` beat `b` on `key` toward `end`; null when `b` has no value. */
function rankIn(b: Body, scope: readonly Body[], key: RankKey, end: 'most' | 'least') {
  const v = rankValue(b, key);
  if (v === null) return null;
  let better = 0;
  for (const o of scope) {
    const w = rankValue(o, key);
    if (w !== null && (end === 'most' ? w > v : w < v)) better++;
  }
  return better + 1;
}

/**
 * One line on where a world stands: among the planets for a planet ("Largest planet",
 * "Farthest planet from the Sun"), among every world you can visit otherwise ("Smallest of
 * the 10 worlds you can visit"); a moon is its planet's ("Earth's only moon"). The first
 * property in `RANKED` that the world leads wins; failing that, its best rank, earliest
 * property first ("2nd smallest planet").
 */
export function rankLine(id: BodyId, worlds: readonly BodyId[]): string {
  const b = need(id);
  if (b.kind === 'moon' && b.parent) {
    const parent = need(b.parent);
    return parent.moons === 1
      ? `${parent.name}'s only moon`
      : `One of ${parent.name}'s ${String(parent.moons)} moons`;
  }
  const planets = b.kind === 'planet';
  const scope = planets
    ? worlds.map(need).filter((o) => o.kind === 'planet')
    : worlds.map(need).filter((o) => o.kind !== 'star');
  let best: { rank: number; text: string } | null = null;
  for (const r of RANKED) {
    for (const end of ['most', 'least'] as const) {
      const word = r[end];
      if (!word) continue;
      const rank = rankIn(b, scope, r.key, end);
      if (rank === null || (best && rank >= best.rank)) continue;
      const tail = end === 'most' && 'mostTail' in r ? r.mostTail : r.tail;
      const ord = rank === 1 ? '' : `${ordinal(rank)} `;
      const text =
        r.key === 'moons'
          ? planets
            ? `${capitalise(`${ord}most moons of any planet`)}`
            : `${capitalise(`${ord}most moons of the ${String(scope.length)} worlds you can visit`)}`
          : planets
            ? capitalise(`${ord}${word} planet${tail}`)
            : capitalise(
                `${ord}${word}${tail} of the ${String(scope.length)} worlds you can visit`,
              );
      best = { rank, text };
      if (rank === 1) return text;
    }
  }
  if (!best) throw new Error(`No rank for ${id}`);
  return best.text;
}

// ---------------------------------------------------------------------------------------------
// The comparison

/** The world a comparison is with: the last world, else Earth (on Earth, the Moon). */
export function referenceWorld(id: BodyId, last: BodyId | null): BodyId {
  if (last && last !== id) return last;
  return id === 'earth' ? 'moon' : 'earth';
}

/**
 * The panel's gravity line: compared with the last world, or with Earth at first. On Earth
 * before any trip there is nothing to compare with yet, so it says Earth is the yardstick
 * ("Gravity 9.8 m/s², the yardstick for other worlds") rather than measuring it by the Moon.
 */
export function gravityLine(id: BodyId, last: BodyId | null): string {
  if (id === 'earth' && (last === null || last === 'earth')) {
    return `Gravity ${formatGravity(need('earth').gravityMS2)} m/s², the yardstick for other worlds`;
  }
  return gravityComparison(id, referenceWorld(id, last));
}

/** "Gravity 0.38× Earth", "Gravity about the same as Venus". */
export function gravityComparison(id: BodyId, reference: BodyId): string {
  const said = compareWith(
    need(id).gravityMS2,
    need(reference).gravityMS2,
    nameInSentence(reference),
  );
  return `Gravity ${said.charAt(0).toLowerCase()}${said.slice(1)}`;
}

// ---------------------------------------------------------------------------------------------
// Facts

const KIND_LABEL: Readonly<Record<Body['kind'], string>> = {
  star: 'Star',
  planet: 'Planet',
  'dwarf-planet': 'Dwarf planet',
  moon: 'Moon',
};

/** "Planet, 4th from the Sun", "Moon of Earth", "Dwarf planet". */
export function kindLine(id: BodyId, worlds: readonly BodyId[]): string {
  const b = need(id);
  if (b.kind === 'moon' && b.parent) return `Moon of ${need(b.parent).name}`;
  if (b.kind !== 'planet' || !b.orbit) return KIND_LABEL[b.kind];
  const order = worlds
    .map(need)
    .filter((o) => o.kind === 'planet' && o.orbit)
    .toSorted((x, y) => (x.orbit?.distanceE6Km ?? 0) - (y.orbit?.distanceE6Km ?? 0))
    .indexOf(b);
  return `Planet, ${ordinal(order + 1)} from the Sun`;
}

/** Giants are measured at the 1-bar level, where the figure stands. */
const isGiant = (b: Body) => b.surfacePressureBar === null && b.kind === 'planet';

function diameter(b: Body): Fact {
  return {
    label: 'Diameter',
    value: `${formatNumber(b.diameterKm)} km`,
    note: isGiant(b) ? 'at the equator, 1-bar level' : 'at the equator',
    source: 'nssdca',
  };
}

function gravity(b: Body): Fact {
  return {
    label: 'Surface gravity',
    value: `${formatGravity(b.gravityMS2)} m/s²`,
    ...(isGiant(b) ? { note: 'at the 1-bar level' } : {}),
    source: 'nssdca',
  };
}

/** Hours, with Earth days when longer than two. */
function hours(h: number): { value: string; note?: string } {
  const abs = Math.abs(h);
  const value = `${formatNumber(abs)} hours`;
  return abs > 2 * HOURS_PER_DAY
    ? { value, note: `${rough(abs / HOURS_PER_DAY)} Earth days` }
    : { value };
}

function dayLength(b: Body): Fact | null {
  if (b.dayLengthH === null) return null;
  return {
    label: 'Length of day',
    ...hours(b.dayLengthH),
    source: 'nssdca',
  };
}

function year(b: Body): Fact | null {
  if (!b.orbit) return null;
  const days = b.orbit.periodDays;
  const around = b.parent === 'sun' ? 'Year' : `Orbit of ${need(b.parent ?? 'sun').name}`;
  return {
    label: around,
    value: `${formatNumber(days)} Earth days`,
    ...(days > 2 * DAYS_PER_YEAR ? { note: `${rough(days / DAYS_PER_YEAR)} Earth years` } : {}),
    source: 'nssdca',
  };
}

function distance(b: Body): Fact | null {
  if (!b.orbit) return null;
  const fromSun = b.parent === 'sun';
  const d = b.orbit.distanceE6Km;
  return {
    label: fromSun ? 'Distance from the Sun' : `Distance from ${need(b.parent ?? 'sun').name}`,
    value: fromSun ? `${formatNumber(d)} million km` : `${formatNumber(thousands(d))} thousand km`,
    note: fromSun ? `${rough(d / AU_E6_KM)} AU, mean` : 'mean',
    source: 'nssdca',
  };
}

function temperature(b: Body): Fact {
  return {
    label: 'Mean temperature',
    value: `${formatNumber(b.meanTemperatureC)} °C`,
    ...(isGiant(b) ? { note: 'at the 1-bar level' } : {}),
    source: 'nssdca',
  };
}

function moons(b: Body): Fact | null {
  if (b.moons === null) return null;
  return {
    label: 'Moons',
    value: b.moons === 0 ? 'None' : `${String(b.moons)} known`,
    source: 'nssdca',
  };
}

const present = <T>(xs: (T | null)[]): T[] => xs.filter((x): x is T => x !== null);

/** The overview tab's facts, as a visitor would ask them. */
export function overviewFacts(id: BodyId): Fact[] {
  const b = need(id);
  return present([
    diameter(b),
    gravity(b),
    dayLength(b),
    year(b),
    distance(b),
    temperature(b),
    moons(b),
  ]);
}

const joinNotes = (...notes: (string | null | undefined)[]) => notes.filter(Boolean).join(', ');

function rotation(b: Body): Fact {
  const h = hours(b.rotationPeriodH);
  return {
    label: 'Rotation period',
    value: h.value,
    note: joinNotes('sidereal', b.rotationPeriodH < 0 ? 'spins backwards' : null, h.note),
    source: 'nssdca',
  };
}

const yesNo = (v: boolean | null) => (v === null ? 'Unknown' : v ? 'Yes' : 'No');

/** Every property, grouped, with its unit and source. */
export function propertyGroups(id: BodyId): FactGroup[] {
  const b = need(id);
  const o = b.orbit;
  const aroundSun = b.parent === 'sun';
  const groups: FactGroup[] = [
    {
      title: 'Size and mass',
      facts: [
        diameter(b),
        {
          label: 'Mass',
          value: `${formatNumber(b.massE24Kg)} × 10²⁴ kg`,
          source: 'nssdca',
        },
        {
          label: 'Density',
          value: `${formatNumber(b.densityKgM3)} kg/m³`,
          note: 'mean',
          source: 'nssdca',
        },
        gravity(b),
        {
          label: 'Escape velocity',
          value: `${formatNumber(b.escapeVelocityKmS)} km/s`,
          source: 'nssdca',
        },
      ],
    },
    {
      title: 'Spin',
      facts: present([
        rotation(b),
        b.dayLengthH === null
          ? null
          : { ...dayLength(b)!, note: joinNotes('sunrise to sunrise', hours(b.dayLengthH).note) },
        {
          label: 'Axial tilt',
          value: `${formatNumber(b.obliquityDeg)}°`,
          note: 'to its orbit',
          source: 'nssdca',
        },
      ]),
    },
  ];
  if (o) {
    const parent = need(b.parent ?? 'sun').name;
    const km = (e6: number) =>
      aroundSun ? `${formatNumber(e6)} million km` : `${formatNumber(thousands(e6))} thousand km`;
    groups.push({
      title: aroundSun ? 'Orbit of the Sun' : `Orbit of ${parent}`,
      facts: present([
        distance(b),
        {
          label: aroundSun ? 'Closest to the Sun' : `Closest to ${parent}`,
          value: km(o.perihelionE6Km),
          source: 'nssdca',
        },
        {
          label: aroundSun ? 'Farthest from the Sun' : `Farthest from ${parent}`,
          value: km(o.aphelionE6Km),
          source: 'nssdca',
        },
        { ...year(b)!, label: 'Orbital period' },
        {
          label: 'Orbital speed',
          value: `${formatNumber(o.velocityKmS)} km/s`,
          note: 'mean',
          source: 'nssdca',
        },
        {
          label: 'Inclination',
          value: `${formatNumber(o.inclinationDeg)}°`,
          note: 'to the ecliptic',
          source: 'nssdca',
        },
        {
          label: 'Eccentricity',
          value: formatNumber(o.eccentricity),
          note: 'no unit; 0 is a circle',
          source: 'nssdca',
        },
      ]),
    });
  }
  groups.push({
    title: 'Surface and surroundings',
    facts: present([
      temperature(b),
      {
        label: 'Surface pressure',
        ...(b.surfacePressureBar === null
          ? { value: 'No solid surface' }
          : b.surfacePressureBar === 0
            ? { value: '0 bar', note: 'almost no air; below the sheet’s precision' }
            : {
                value: `${formatNumber(b.surfacePressureBar)} bar`,
                note: 'Earth at sea level is 1 bar',
              }),
        source: 'nssdca',
      },
      moons(b),
      { label: 'Ring system', value: yesNo(b.rings), source: 'nssdca' },
      { label: 'Global magnetic field', value: yesNo(b.magneticField), source: 'nssdca' },
    ]),
  });
  if (b.discovery) {
    groups.push({
      title: 'Discovery',
      facts: [
        { label: 'Discovered', value: String(b.discovery.year), source: 'wikidata' },
        { label: 'By', value: listOf(b.discovery.discoverers), source: 'wikidata' },
      ],
    });
  }
  return groups;
}

/** "A", "A and B", "A, B and C". */
export function listOf(names: readonly string[]): string {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)!}`;
}

/** The sources the facts cite, in first-cited order. */
export function sourcesOf(groups: readonly FactGroup[]): SourceId[] {
  return [...new Set(groups.flatMap((g) => g.facts.map((f) => f.source)))];
}

/** A body by id; `parent` fields are typed as plain strings by the schema. */
function need(id: BodyId | string): Body {
  const b = bodyById(id as BodyId);
  if (!b) throw new Error(`No body ${id}`);
  return b;
}

import { CATALOGUE, type CatalogueEntry } from './catalogue.ts';
import { bodiesSchema, type Body } from './schema.ts';
import {
  factFlag,
  factNumber,
  type HorizonsPhysical,
  type PlanetRow,
  type SunRow,
  type SunSheet,
} from './sources.ts';

/** Kelvin to °C, rounded to the whole degree the fact sheets use. */
const kelvinToC = (k: number) => Math.round(k - 273.15);

export interface Sources {
  planets: Map<string, Map<PlanetRow, string>>;
  sun: SunSheet;
  discoveries: Map<string, { year: number; discoverers: string[] }>;
}

/** Builds every body from the parsed sources, in catalogue order, and validates the result. */
export function buildBodies(sources: Sources): Body[] {
  return bodiesSchema.parse(CATALOGUE.map((entry) => buildBody(entry, sources)));
}

function buildBody(entry: CatalogueEntry, { planets, sun, discoveries }: Sources): Body {
  const base = {
    id: entry.id,
    name: entry.name,
    kind: entry.kind,
    parent: entry.parent,
    naifId: entry.naifId,
    discovery: discoveries.get(entry.wikidata) ?? null,
  };
  if (entry.nssdca === null) {
    const n = (label: SunRow) => num(sun.rows.get(label) ?? '', `Sun: ${label}`);
    return {
      ...base,
      massE24Kg: n('Mass (10^24 kg)'),
      diameterKm: 2 * n('Volumetric mean radius (km)'),
      densityKgM3: n('Mean density (kg/m^3)'),
      gravityMS2: n('Surface gravity (eq.) (m/s^2)'),
      escapeVelocityKmS: n('Escape velocity (km/s)'),
      rotationPeriodH: n('Sidereal rotation period (hrs)*'),
      dayLengthH: null,
      orbit: null,
      obliquityDeg: n('Obliquity to ecliptic (deg.)'),
      meanTemperatureC: kelvinToC(sun.effectiveTemperatureK),
      surfacePressureBar: null,
      moons: null,
      rings: false,
      magneticField: true,
    };
  }
  const column = planets.get(entry.nssdca);
  if (!column) throw new Error(`No fact-sheet column ${entry.nssdca}`);
  const text = (label: PlanetRow) => column.get(label) ?? '';
  const n = (label: PlanetRow) => num(text(label), `${entry.name}: ${label}`);
  return {
    ...base,
    massE24Kg: n('Mass (10^24kg)'),
    diameterKm: n('Diameter (km)'),
    densityKgM3: n('Density (kg/m^3)'),
    gravityMS2: n('Gravity (m/s^2)'),
    escapeVelocityKmS: n('Escape Velocity (km/s)'),
    rotationPeriodH: n('Rotation Period (hours)'),
    dayLengthH: n('Length of Day (hours)'),
    orbit: {
      distanceE6Km: n('Distance from Sun (10^6 km)'),
      perihelionE6Km: n('Perihelion (10^6 km)'),
      aphelionE6Km: n('Aphelion (10^6 km)'),
      periodDays: n('Orbital Period (days)'),
      velocityKmS: n('Orbital Velocity (km/s)'),
      inclinationDeg: n('Orbital Inclination (degrees)'),
      eccentricity: n('Orbital Eccentricity'),
    },
    obliquityDeg: n('Obliquity to Orbit (degrees)'),
    meanTemperatureC: n('Mean Temperature (C)'),
    // The giants' "Unknown": there is no solid surface to measure the pressure at.
    surfacePressureBar: factNumber(text('Surface Pressure (bars)')),
    moons: n('Number of Moons'),
    rings: factFlag(text('Ring System?')) ?? fail(`${entry.name}: rings`),
    magneticField: factFlag(text('Global Magnetic Field?')),
  };
}

/** A fact-sheet number that must be known. */
function num(text: string, what: string): number {
  return factNumber(text) ?? fail(what);
}

function fail(what: string): never {
  throw new Error(`Missing ${what}`);
}

/** Tolerances for the Horizons cross-check, as fractions. */
export const CROSS_CHECK = {
  /** NSSDCA's diameter is equatorial and Horizons' radius volumetric: the giants' bulge is ~3.5 %. */
  radius: 0.04,
  density: 0.02,
} as const;

/**
 * Compares each body's fact-sheet radius and density with JPL Horizons and lists every
 * disagreement beyond the tolerance. An empty list means the two sources agree.
 */
export function crossCheck(
  bodies: readonly Body[],
  horizons: ReadonlyMap<number, HorizonsPhysical>,
): string[] {
  const problems: string[] = [];
  for (const body of bodies) {
    const h = horizons.get(body.naifId);
    if (!h) {
      problems.push(`${body.name}: no Horizons data`);
      continue;
    }
    const radiusOff = Math.abs(body.diameterKm / 2 / h.meanRadiusKm - 1);
    const densityOff = Math.abs(body.densityKgM3 / 1000 / h.densityGCm3 - 1);
    if (radiusOff > CROSS_CHECK.radius)
      problems.push(
        `${body.name}: radius differs from Horizons by ${(radiusOff * 100).toFixed(1)} %`,
      );
    if (densityOff > CROSS_CHECK.density)
      problems.push(
        `${body.name}: density differs from Horizons by ${(densityOff * 100).toFixed(1)} %`,
      );
  }
  return problems;
}

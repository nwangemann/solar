import {
  Body as AstroBody,
  GeoMoon,
  HelioVector,
  RotateVector,
  RotationAxis,
  Rotation_EQJ_ECL,
  type Vector,
} from 'astronomy-engine';
import { bodyById, type BodyId } from './bodies/index.ts';
import { SCALE, compressPosition, systemRadius } from './scale.ts';
import type { Vec3 } from './sphere.ts';

/**
 * Where the bodies are on a date, for the system view, from astronomy-engine (VSOP87 for the
 * planets, a lunar theory for the Moon, an integrated orbit for Pluto), computed in the
 * browser. Scene axes: the ecliptic of J2000 is the x–z plane, ecliptic north is +y, and the
 * March equinox direction is +x.
 */

/** Bodies in the system view, outward from the Sun, the Moon after Earth. */
export const SYSTEM_IDS = [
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
] as const satisfies readonly BodyId[];

export type SystemId = (typeof SYSTEM_IDS)[number];

/**
 * Bodies with no small map bundled, drawn plain in the system view: no source map has been
 * downloaded for the Sun or Pluto yet (docs/data-sources.md). Remove an id here once
 * `npm run textures` has made its `<id>-small.webp`.
 */
const UNMAPPED: ReadonlySet<SystemId> = new Set<SystemId>(['sun', 'pluto']);

/** A body's small map for the system view, or null when none is bundled. */
export function smallMap(id: SystemId): string | null {
  return UNMAPPED.has(id) ? null : `textures/${id}-small.webp`;
}

const ASTRO: Record<SystemId, AstroBody> = {
  sun: AstroBody.Sun,
  mercury: AstroBody.Mercury,
  venus: AstroBody.Venus,
  earth: AstroBody.Earth,
  moon: AstroBody.Moon,
  mars: AstroBody.Mars,
  jupiter: AstroBody.Jupiter,
  saturn: AstroBody.Saturn,
  uranus: AstroBody.Uranus,
  neptune: AstroBody.Neptune,
  pluto: AstroBody.Pluto,
};

const EQJ_TO_ECL = Rotation_EQJ_ECL();

/** An equatorial (EQJ) vector as a scene vector: ecliptic x, ecliptic north as +y. */
function toScene(v: Vector, out: Vec3): Vec3 {
  const e = RotateVector(EQJ_TO_ECL, v);
  out.x = e.x;
  out.y = e.z;
  out.z = -e.y;
  return out;
}

/** True heliocentric position, AU, scene axes. The Moon's is Earth's plus its geocentric offset. */
export function heliocentric(id: SystemId, date: Date, out: Vec3): Vec3 {
  if (id === 'sun') {
    out.x = out.y = out.z = 0;
    return out;
  }
  return toScene(HelioVector(ASTRO[id], date), out);
}

/** The Moon's true direction from Earth, unit, scene axes. */
export function moonDirection(date: Date, out: Vec3): Vec3 {
  toScene(GeoMoon(date), out);
  const r = Math.hypot(out.x, out.y, out.z);
  out.x /= r;
  out.y /= r;
  out.z /= r;
  return out;
}

/** A body's north pole (IAU rotation axis), unit, scene axes. */
export function northPole(id: SystemId, date: Date, out: Vec3): Vec3 {
  return toScene(RotationAxis(ASTRO[id], date).north, out);
}

export interface SystemBody {
  id: SystemId;
  /** Compressed position, scene units. */
  position: Vec3;
  /** Enlarged radius, scene units. */
  radius: number;
  /** North pole, unit. */
  north: Vec3;
}

function radiusKm(id: SystemId): number {
  const body = bodyById(id);
  if (!body) throw new Error(`No data for ${id}`);
  return body.diameterKm / 2;
}

/** Every body's place, size and pole on `date`, in the system view's compressed scale. */
export function systemLayout(date: Date): SystemBody[] {
  const au: Vec3 = { x: 0, y: 0, z: 0 };
  const bodies = SYSTEM_IDS.map((id): SystemBody => {
    const position: Vec3 = { x: 0, y: 0, z: 0 };
    if (id !== 'moon') compressPosition(heliocentric(id, date, au), position);
    return {
      id,
      position,
      radius: systemRadius(radiusKm(id)),
      north: northPole(id, date, { x: 0, y: 0, z: 0 }),
    };
  });
  const earth = bodies.find((b) => b.id === 'earth')!;
  const moon = bodies.find((b) => b.id === 'moon')!;
  const dir = moonDirection(date, au);
  moon.position.x = earth.position.x + dir.x * SCALE.moonDistance;
  moon.position.y = earth.position.y + dir.y * SCALE.moonDistance;
  moon.position.z = earth.position.z + dir.z * SCALE.moonDistance;
  return bodies;
}

const DAY_MS = 86_400_000;

/**
 * A body's orbit in the compressed scale: `samples` points over one sidereal period centred on
 * `date`, as xyz triples, so the body sits on its own ring. The Moon's is round Earth's centre
 * (relative positions); the Sun has none.
 */
export function orbitPath(id: Exclude<SystemId, 'sun'>, date: Date, samples: number): Float32Array {
  const period = bodyById(id)?.orbit?.periodDays;
  if (!period) throw new Error(`No orbit for ${id}`);
  const out = new Float32Array(samples * 3);
  const v: Vec3 = { x: 0, y: 0, z: 0 };
  const p: Vec3 = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < samples; i++) {
    const t = new Date(date.getTime() + (i / samples - 0.5) * period * DAY_MS);
    if (id === 'moon') {
      moonDirection(t, p);
      p.x *= SCALE.moonDistance;
      p.y *= SCALE.moonDistance;
      p.z *= SCALE.moonDistance;
    } else compressPosition(heliocentric(id, t, v), p);
    out[i * 3] = p.x;
    out[i * 3 + 1] = p.y;
    out[i * 3 + 2] = p.z;
  }
  return out;
}

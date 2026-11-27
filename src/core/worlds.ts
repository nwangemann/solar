import { bodyById, type BodyId } from './bodies/index.ts';
import { angularRadius } from './sky.ts';
import type { Vec3 } from './sphere.ts';

/**
 * How each world looks and where the figure starts on it, as data. For now the Moon only; the
 * other worlds join when their surfaces do.
 *
 * Directions are in the world's own frame, with three's sphere mapping: an equirectangular
 * map's centre (longitude 0) faces +x and its north pole +y. The Moon keeps one face to Earth,
 * so Earth stays over longitude 0 (+x) in its sky.
 */

/** Radius every world is drawn at, world units. Real sizes differ; scaling them is a later step. */
export const WORLD_RADIUS = 6;

export interface SkyBody {
  id: BodyId;
  /** Unit direction from the world, in its frame. */
  direction: Vec3;
  /** True angular radius from this world, radians. */
  angularRadius: number;
  color: string;
  /** Surface map under `public/`, or null. */
  texture: string | null;
}

export interface WorldLook {
  id: BodyId;
  /** Surface colour, also shown while the texture loads. */
  color: string;
  /** Surface map under `public/`, or null when none is bundled yet. */
  texture: string | null;
  /** Where the figure starts: `up` on the surface, and the frame's +z (the camera's side). */
  spawn: { up: Vec3; towardZ: Vec3 };
  /** Unit direction toward the Sun, in the world's frame. */
  sunDirection: Vec3;
  sky: SkyBody[];
}

const KM_PER_AU = 149.6e6;

function radiusKm(id: BodyId): number {
  const body = bodyById(id);
  if (!body) throw new Error(`No data for ${id}`);
  return body.diameterKm / 2;
}

/** Earth seen from the Moon at the Moon's mean distance. */
function earthFromMoon(): number {
  const orbit = bodyById('moon')?.orbit;
  if (!orbit) throw new Error('No orbit for the Moon');
  return angularRadius(radiusKm('earth'), orbit.distanceE6Km * 1e6);
}

/** The Sun from anywhere near Earth's orbit (the Moon). */
function sunNearEarth(): number {
  return angularRadius(radiusKm('sun'), KM_PER_AU);
}

/** Unit vector at `elevationDeg` above the equator toward +x, turned `azimuthDeg` toward +z. */
export function direction(elevationDeg: number, azimuthDeg: number): Vec3 {
  const e = (elevationDeg * Math.PI) / 180;
  const a = (azimuthDeg * Math.PI) / 180;
  return { x: Math.cos(e) * Math.cos(a), y: Math.sin(e), z: Math.cos(e) * Math.sin(a) };
}

/**
 * The Moon. The figure starts on the equator 82° east of the point under Earth (longitude
 * increases toward −z), clear of the map's stretched poles, facing Earth, so it stands 8° above
 * the horizon straight ahead. The Sun's direction is a fixed, plausible one (the
 * near side partly lit, Earth showing a phase) until positions come from the ephemeris.
 */
export const MOON: WorldLook = {
  id: 'moon',
  color: '#8d8a84',
  texture: 'textures/moon.webp',
  spawn: { up: direction(0, -82), towardZ: { x: -1, y: 0, z: 0 } },
  sunDirection: direction(25, -70),
  sky: [
    {
      id: 'earth',
      direction: { x: 1, y: 0, z: 0 },
      angularRadius: earthFromMoon(),
      color: '#3d6fb4',
      texture: 'textures/earth.webp',
    },
  ],
};

export const SUN_FROM_MOON = { angularRadius: sunNearEarth(), color: '#fff6e0' };

/** How a body is named in a sentence: "the Moon", "the Sun", otherwise its name. */
export function nameInSentence(id: BodyId): string {
  const name = bodyById(id)?.name ?? id;
  return id === 'moon' || id === 'sun' ? `the ${name}` : name;
}

/** Surface gravity from the data, m/s². */
export function gravityOf(id: BodyId): number {
  const g = bodyById(id)?.gravityMS2;
  if (!(g && g > 0)) throw new Error(`No gravity for ${id}`);
  return g;
}

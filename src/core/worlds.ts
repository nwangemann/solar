import { bodyById, type BodyId } from './bodies/index.ts';
import { angularRadius } from './sky.ts';
import type { Vec3 } from './sphere.ts';

/**
 * How each world looks and where the figure starts on it, as data (ADR 7). One entry per
 * landable world: every planet, the Moon and Pluto (the Sun is seen from the system view only).
 *
 * Directions are in the world's own frame, with three's sphere mapping: an equirectangular
 * map's centre (longitude 0) faces +x, its north pole +y, and east longitude increases toward
 * −z. The Moon keeps one face to Earth, so Earth stays over longitude 0 (+x) in its sky.
 */

/** Radius every world is drawn at, world units. Real sizes differ; the system view scales them. */
export const WORLD_RADIUS = 6;

/** How far the giants' platform floats above the cloud deck, world units. */
export const PLATFORM_HEIGHT = 0.15;

/** How far the figure may walk from the platform's centre, world units along the surface. */
export const PLATFORM_WALK_RADIUS = 1.6;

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

/** A glow round the limb and a coloured daytime sky, for worlds with air. */
export interface Atmosphere {
  /** Colour of the limb glow. */
  rim: string;
  /** Limb glow strength, 0–1. */
  rimStrength: number;
  /**
   * Sky colour in full daylight, fading to space as the Sun sets, or null where the air is too
   * thin to light the sky (Pluto). Illustrative, not measured.
   */
  sky: string | null;
  /** Cloud cover hides the Sun's disc and the stars all day and all night (Venus). */
  overcast: boolean;
}

/** Saturn's main rings, in its equatorial plane. */
export interface Rings {
  /** Inner and outer edge, km from the planet's centre. */
  innerKm: number;
  outerKm: number;
  /** Radial strip map (inner edge on the left), with alpha. */
  texture: string | null;
  color: string;
}

export interface WorldLook {
  id: BodyId;
  /** Surface (or cloud-deck) colour, also shown while the texture loads. */
  color: string;
  /** Surface map under `public/`, or null when none is bundled. */
  texture: string | null;
  /** Gas and ice giants have no ground: the figure stands on a platform at the 1-bar level. */
  ground: 'surface' | 'platform';
  /** Where the figure starts: `up` on the surface, and the frame's +z (the camera's side). */
  spawn: { up: Vec3; towardZ: Vec3 };
  /** Unit direction toward the Sun, in the world's frame. */
  sunDirection: Vec3;
  /** The Sun's true angular radius from this world, radians. */
  sunAngularRadius: number;
  /** Sunlight and ambient light intensities. Exposed so every world reads; not to scale. */
  light: { sun: number; ambient: number; ambientColor: string };
  atmosphere: Atmosphere | null;
  rings: Rings | null;
  sky: SkyBody[];
}

/** The Sun's disc in a world's sky. */
export const SUN_DISC_COLOR = '#fff6e0';

function radiusKm(id: BodyId): number {
  const body = bodyById(id);
  if (!body) throw new Error(`No data for ${id}`);
  return body.diameterKm / 2;
}

/** Mean distance from the Sun, km: the Moon's is Earth's. */
function sunDistanceKm(id: BodyId): number {
  const orbit = bodyById(id === 'moon' ? 'earth' : id)?.orbit;
  if (!orbit) throw new Error(`No orbit for ${id}`);
  return orbit.distanceE6Km * 1e6;
}

/** The Sun's angular radius from a world at its mean distance. */
export function sunAngularRadius(id: BodyId): number {
  return angularRadius(radiusKm('sun'), sunDistanceKm(id));
}

/** The Moon and Earth seen from each other at the Moon's mean distance. */
function earthMoonDistanceKm(): number {
  const orbit = bodyById('moon')?.orbit;
  if (!orbit) throw new Error('No orbit for the Moon');
  return orbit.distanceE6Km * 1e6;
}

/** Unit vector at `elevationDeg` above the equator toward +x, turned `azimuthDeg` toward +z. */
export function direction(elevationDeg: number, azimuthDeg: number): Vec3 {
  const e = (elevationDeg * Math.PI) / 180;
  const a = (azimuthDeg * Math.PI) / 180;
  return { x: Math.cos(e) * Math.cos(a), y: Math.sin(e), z: Math.cos(e) * Math.sin(a) };
}

/** A place on a world's map: latitude (north +) and east longitude, degrees. */
export function place(latDeg: number, eastLonDeg: number): Vec3 {
  return direction(latDeg, -eastLonDeg);
}

const NORTH: Vec3 = { x: 0, y: 1, z: 0 };

/** A world's Sun light: the same on every world, so each one reads (real sunlight falls as 1/d²). */
const DAYLIGHT = { sun: 2.6, ambient: 0.35, ambientColor: '#ffffff' };

/**
 * Saturn's main rings, from the inner edge of the C ring to the outer edge of the A ring
 * (NASA NSSDCA Saturnian Rings Fact Sheet).
 */
export const SATURN_RINGS_KM = { inner: 74_658, outer: 136_775 };

/**
 * The worlds. Spawn points sit away from the maps' stretched poles, with the camera to the
 * north (the figure faces the equator) except on the Moon, where the figure faces Earth. Sun
 * directions are fixed, plausible ones (each spawn in daylight) until positions come from the
 * ephemeris.
 */
export const WORLDS = {
  mercury: {
    id: 'mercury',
    color: '#8c8680',
    texture: 'textures/mercury.webp',
    ground: 'surface',
    // Inside Caloris Planitia, the great impact basin.
    spawn: { up: place(25, 160), towardZ: NORTH },
    sunDirection: place(35, 175),
    sunAngularRadius: sunAngularRadius('mercury'),
    light: DAYLIGHT,
    atmosphere: null,
    rings: null,
    sky: [],
  },
  venus: {
    id: 'venus',
    color: '#a5714a',
    texture: 'textures/venus.webp',
    ground: 'surface',
    // The plains south of Ishtar Terra.
    spawn: { up: place(40, 5), towardZ: NORTH },
    sunDirection: place(50, 20),
    sunAngularRadius: sunAngularRadius('venus'),
    // Under the cloud deck the light is diffuse and orange; no Sun disc is seen.
    light: { sun: 0.9, ambient: 0.8, ambientColor: '#f0c8a0' },
    atmosphere: { rim: '#f0b468', rimStrength: 0.45, sky: '#b97a3e', overcast: true },
    rings: null,
    sky: [],
  },
  earth: {
    id: 'earth',
    color: '#3d6fb4',
    texture: 'textures/earth.webp',
    ground: 'surface',
    // The Sahel, near Lake Chad, on a northern summer afternoon.
    spawn: { up: place(10, 15), towardZ: NORTH },
    sunDirection: place(23, 0),
    sunAngularRadius: sunAngularRadius('earth'),
    light: { ...DAYLIGHT, ambient: 0.45, ambientColor: '#cfe0ff' },
    atmosphere: { rim: '#7fb2ff', rimStrength: 0.4, sky: '#6f9fd6', overcast: false },
    rings: null,
    sky: [
      {
        id: 'moon',
        direction: direction(30, 60),
        angularRadius: angularRadius(radiusKm('moon'), earthMoonDistanceKm()),
        color: '#8d8a84',
        texture: 'textures/moon-small.webp',
      },
    ],
  },
  /**
   * The figure starts on the equator 82° east of the point under Earth, clear of the map's
   * stretched poles, facing Earth, so it stands 8° above the horizon straight ahead.
   */
  moon: {
    id: 'moon',
    color: '#8d8a84',
    texture: 'textures/moon.webp',
    ground: 'surface',
    spawn: { up: direction(0, -82), towardZ: { x: -1, y: 0, z: 0 } },
    sunDirection: direction(25, -70),
    sunAngularRadius: sunAngularRadius('moon'),
    light: DAYLIGHT,
    atmosphere: null,
    rings: null,
    sky: [
      {
        id: 'earth',
        direction: { x: 1, y: 0, z: 0 },
        angularRadius: angularRadius(radiusKm('earth'), earthMoonDistanceKm()),
        color: '#3d6fb4',
        texture: 'textures/earth-small.webp',
      },
    ],
  },
  mars: {
    id: 'mars',
    color: '#b5643c',
    texture: 'textures/mars.webp',
    ground: 'surface',
    // The rim of Valles Marineris.
    spawn: { up: place(-5, -70), towardZ: NORTH },
    sunDirection: place(15, -55),
    sunAngularRadius: sunAngularRadius('mars'),
    light: { ...DAYLIGHT, ambient: 0.45, ambientColor: '#ffd9b8' },
    atmosphere: { rim: '#e0a27a', rimStrength: 0.3, sky: '#c39a74', overcast: false },
    rings: null,
    sky: [],
  },
  jupiter: {
    id: 'jupiter',
    color: '#c2a383',
    texture: 'textures/jupiter.webp',
    ground: 'platform',
    // Just north of the Great Red Spot's latitude.
    spawn: { up: place(-12, 20), towardZ: NORTH },
    sunDirection: place(3, 35),
    sunAngularRadius: sunAngularRadius('jupiter'),
    light: { ...DAYLIGHT, ambient: 0.45, ambientColor: '#f0e0c8' },
    atmosphere: { rim: '#e6d2ad', rimStrength: 0.35, sky: '#6e6656', overcast: false },
    rings: null,
    sky: [],
  },
  /** Mid-northern latitude, facing the equator: the rings arch across the sky ahead. */
  saturn: {
    id: 'saturn',
    color: '#d6bf8a',
    texture: 'textures/saturn.webp',
    ground: 'platform',
    spawn: { up: place(35, 0), towardZ: NORTH },
    sunDirection: place(26, 30),
    sunAngularRadius: sunAngularRadius('saturn'),
    light: { ...DAYLIGHT, ambient: 0.45, ambientColor: '#f4e8c8' },
    atmosphere: { rim: '#ecdcae', rimStrength: 0.3, sky: '#56698a', overcast: false },
    rings: {
      innerKm: SATURN_RINGS_KM.inner,
      outerKm: SATURN_RINGS_KM.outer,
      texture: 'textures/saturn-rings.webp',
      color: '#c8b48a',
    },
    sky: [],
  },
  uranus: {
    id: 'uranus',
    color: '#9fd4dc',
    texture: 'textures/uranus.webp',
    ground: 'platform',
    spawn: { up: place(20, 0), towardZ: NORTH },
    sunDirection: place(40, 20),
    sunAngularRadius: sunAngularRadius('uranus'),
    light: { ...DAYLIGHT, ambient: 0.45, ambientColor: '#d8f4f8' },
    atmosphere: { rim: '#a8eef4', rimStrength: 0.35, sky: '#5f9ea8', overcast: false },
    rings: null,
    sky: [],
  },
  neptune: {
    id: 'neptune',
    color: '#4b6fd0',
    texture: 'textures/neptune.webp',
    ground: 'platform',
    spawn: { up: place(20, 0), towardZ: NORTH },
    sunDirection: place(40, 20),
    sunAngularRadius: sunAngularRadius('neptune'),
    light: { ...DAYLIGHT, ambient: 0.45, ambientColor: '#d0dcff' },
    atmosphere: { rim: '#7f9cff', rimStrength: 0.4, sky: '#34539c', overcast: false },
    rings: null,
    sky: [],
  },
  /** No map is bundled yet (Solar System Scope has none): a plain colour, with a faint blue haze. */
  pluto: {
    id: 'pluto',
    color: '#9c8670',
    texture: null,
    ground: 'surface',
    spawn: { up: place(20, 180), towardZ: NORTH },
    sunDirection: place(40, 195),
    sunAngularRadius: sunAngularRadius('pluto'),
    // The Sun stands high over a bright, plain world: less light keeps it from washing out.
    light: { ...DAYLIGHT, sun: 1.5, ambient: 0.25 },
    atmosphere: { rim: '#8fb4ff', rimStrength: 0.2, sky: null, overcast: false },
    rings: null,
    sky: [],
  },
} as const satisfies Partial<Record<BodyId, WorldLook>>;

export type WorldId = keyof typeof WORLDS;

export const WORLD_IDS = Object.keys(WORLDS) as WorldId[];

export const MOON: WorldLook = WORLDS.moon;

export function isWorldId(id: string): id is WorldId {
  return Object.hasOwn(WORLDS, id);
}

/**
 * The world a deep link names, or null: its id or name in any case (`#/mars`, `#/Mars`), or its
 * NAIF id, as JPL Horizons numbers bodies (`#/499`). The leading `/` is optional.
 */
export function worldFromHash(hash: string): WorldId | null {
  let key: string;
  try {
    key = decodeURIComponent(hash.replace(/^#\/?/, '')).trim().toLowerCase();
  } catch {
    return null;
  }
  if (isWorldId(key)) return key;
  for (const id of WORLD_IDS) {
    const body = bodyById(id);
    if (body && (body.name.toLowerCase() === key || String(body.naifId) === key)) return id;
  }
  return null;
}

/** The canonical deep link of a world, `#/mars`. */
export function worldLink(id: WorldId): string {
  return `#/${id}`;
}

/** Radius the figure walks at: the ground, or the platform above a giant's cloud deck. */
export function walkRadius(look: WorldLook): number {
  return WORLD_RADIUS + (look.ground === 'platform' ? PLATFORM_HEIGHT : 0);
}

/** Inner and outer ring radius in world units, scaled with the planet's 1-bar radius. */
export function ringRadii(look: WorldLook): { inner: number; outer: number } | null {
  if (!look.rings) return null;
  const k = WORLD_RADIUS / radiusKm(look.id);
  return { inner: look.rings.innerKm * k, outer: look.rings.outerKm * k };
}

/**
 * How much daylight a place gets, 0 (night) to 1 (day), from the Sun's height above its
 * horizon: `sunDot` is the dot product of the place's `up` and the Sun direction. The sky
 * fades through twilight, from 7° below the horizon to 15° above it.
 */
export function daylight(sunDot: number): number {
  const lo = Math.sin((-7 * Math.PI) / 180);
  const hi = Math.sin((15 * Math.PI) / 180);
  const t = Math.min(1, Math.max(0, (sunDot - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** `#rrggbb` as 0–1 channels (sRGB, as written). */
export function parseHex(hex: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Not a #rrggbb colour: ${hex}`);
  const n = parseInt(m[1]!, 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

export interface SkyState extends Rgb {
  /** How visible the stars are, 0–1. */
  stars: number;
  /** How visible the Sun's disc is, 0–1. */
  sunDisc: number;
}

/**
 * The sky behind the stars for a given daylight: space at night, the world's sky colour by
 * day, with the stars fading as the sky brightens. `day` is the parsed sky colour (ignored
 * without one). Writes into `out` (sRGB channels) and returns it; allocates nothing.
 */
export function skyAt(
  atmosphere: Atmosphere | null,
  light: number,
  space: Rgb,
  day: Rgb,
  out: SkyState,
): SkyState {
  const lit = atmosphere?.sky ? light : 0;
  out.r = space.r + (day.r - space.r) * lit;
  out.g = space.g + (day.g - space.g) * lit;
  out.b = space.b + (day.b - space.b) * lit;
  const overcast = atmosphere?.overcast ?? false;
  out.stars = overcast ? 0 : 1 - lit;
  out.sunDisc = overcast ? 0 : 1;
  return out;
}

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

/**
 * The sky seen from a world: a seeded starfield and the true apparent size of other bodies.
 * Everything in the sky is drawn on a large sphere that moves with the camera, so it shows no
 * parallax as the figure walks, like objects at astronomical distances.
 */

/** Radius of the sky sphere, world units: well inside the camera's far plane. */
export const SKY_DISTANCE = 400;

export interface Starfield {
  /** xyz per star, on the unit sphere. */
  positions: Float32Array;
  /** rgb per star, 0–1, brightness folded in. */
  colors: Float32Array;
}

/** Small, fast, seedable PRNG (mulberry32): same seed, same sky. Returns values in [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `count` stars spread evenly over the sphere. Most are faint and a few are bright (brightness
 * from a steep power law, as star counts rise with magnitude), tinted from warm to cool white.
 * A procedural stand-in, not a star catalogue.
 */
export function createStarfield(count: number, seed = 1): Starfield {
  const rand = seededRandom(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const z = 2 * rand() - 1;
    const phi = 2 * Math.PI * rand();
    const r = Math.sqrt(1 - z * z);
    positions[i * 3] = r * Math.cos(phi);
    positions[i * 3 + 1] = z;
    positions[i * 3 + 2] = r * Math.sin(phi);
    const brightness = 0.2 + 0.8 * rand() ** 10;
    // Temperature tint: −1 warm (orange-white) to +1 cool (blue-white).
    const tint = 2 * rand() - 1;
    colors[i * 3] = brightness * (1 - Math.max(0, tint) * 0.25);
    colors[i * 3 + 1] = brightness * (1 - Math.abs(tint) * 0.1);
    colors[i * 3 + 2] = brightness * (1 - Math.max(0, -tint) * 0.3);
  }
  return { positions, colors };
}

/** Angular radius, radians, of a sphere of `radiusKm` seen from `distanceKm` (centre to centre). */
export function angularRadius(radiusKm: number, distanceKm: number): number {
  if (!(radiusKm > 0) || !(distanceKm > radiusKm)) {
    throw new RangeError(`Bad size or distance: ${radiusKm} km at ${distanceKm} km`);
  }
  return Math.asin(radiusKm / distanceKm);
}

/** Radius of the sphere that, on the sky sphere, shows the given angular radius. */
export function skyRadius(angular: number, distance = SKY_DISTANCE): number {
  return distance * Math.sin(angular);
}

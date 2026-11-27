/**
 * Converts the downloaded surface maps in `dev/textures-src/` into the WebP files the app loads
 * from `public/textures/`. The sources are downloaded by hand (the hosts refuse scripted
 * downloads); their origin and licence are in `docs/data-sources.md` and `THIRD_PARTY_NOTICES.md`.
 * Needs `cwebp` (libwebp) on PATH. Run with `npm run textures` only when a map changes; the
 * output is committed.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SOURCE_DIR = 'dev/textures-src';
const OUT_DIR = 'public/textures';

interface Map {
  source: string;
  out: string;
  /** Output width, px. */
  width: number;
  /** Output height, px; half the width (equirectangular) unless given. 0 keeps the aspect. */
  height?: number;
  /** WebP quality, 0–100. */
  quality: number;
}

/** A world's surface or cloud deck, walked on from close up: full 2k (docs/adr/0007). */
const surface = (id: string, source: string, quality = 70): Map => ({
  source,
  out: `${id}.webp`,
  width: 2048,
  quality,
});

/** A body's map for the system view. */
const small = (id: string, source: string): Map => ({
  source,
  out: `${id}-small.webp`,
  width: 256,
  quality: 82,
});

const MAPS: Map[] = [
  surface('mercury', '2k_mercury.jpg'),
  surface('venus', '2k_venus_surface.jpg'),
  surface('earth', '2k_earth_daymap.jpg'),
  surface('moon', '2k_moon.jpg'),
  surface('mars', '2k_mars.jpg'),
  surface('jupiter', '2k_jupiter.jpg'),
  surface('saturn', '2k_saturn.jpg'),
  surface('uranus', '2k_uranus.jpg'),
  surface('neptune', '2k_neptune.jpg'),
  // Saturn's rings: a radial strip with alpha, inner edge on the left.
  {
    source: '2k_saturn_ring_alpha.png',
    out: 'saturn-rings.webp',
    width: 1024,
    height: 0,
    quality: 80,
  },
  // Bodies in another world's sky are a few dozen pixels across: small maps are plenty.
  { source: '2k_earth_daymap.jpg', out: 'earth-small.webp', width: 512, quality: 82 },
  { source: '2k_moon.jpg', out: 'moon-small.webp', width: 256, quality: 82 },
  // The system view draws each body at most a few hundred pixels across (docs/adr/0008).
  small('sun', '2k_sun.jpg'),
  small('mercury', '2k_mercury.jpg'),
  // Venus is seen from space by its cloud tops, not the radar map of its ground.
  small('venus', '2k_venus_atmosphere.jpg'),
  small('mars', '2k_mars.jpg'),
  small('jupiter', '2k_jupiter.jpg'),
  small('saturn', '2k_saturn.jpg'),
  small('uranus', '2k_uranus.jpg'),
  small('neptune', '2k_neptune.jpg'),
];

const kb = (n: number) => `${Math.round(n / 1024)} KB`;

try {
  execFileSync('cwebp', ['-version'], { stdio: 'ignore' });
} catch {
  throw new Error('cwebp not found: install libwebp (e.g. `brew install webp`).');
}

for (const m of MAPS) {
  const src = join(SOURCE_DIR, m.source);
  if (!existsSync(src)) {
    console.warn(`Skipped ${m.out}: ${src} is missing (download it first, docs/data-sources.md).`);
    continue;
  }
  const out = join(OUT_DIR, m.out);
  execFileSync('cwebp', [
    '-quiet',
    // Keep the alpha exact where there is one (the rings).
    '-exact',
    '-q',
    String(m.quality),
    '-resize',
    String(m.width),
    String(m.height ?? m.width / 2),
    src,
    '-o',
    out,
  ]);
  console.log(`${m.source} (${kb(statSync(src).size)}) -> ${out} (${kb(statSync(out).size)})`);
}

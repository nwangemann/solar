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
  /** Output width, px; height is half (equirectangular). */
  width: number;
  /** WebP quality, 0–100. */
  quality: number;
}

const MAPS: Map[] = [
  // The surface the figure walks on: full 2k.
  { source: '2k_moon.jpg', out: 'moon.webp', width: 2048, quality: 70 },
  // Earth in the Moon's sky is about 1.9° across, a few dozen pixels: 512 px is plenty.
  { source: '2k_earth_daymap.jpg', out: 'earth.webp', width: 512, quality: 82 },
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
    '-q',
    String(m.quality),
    '-resize',
    String(m.width),
    String(m.width / 2),
    src,
    '-o',
    out,
  ]);
  console.log(`${m.source} (${kb(statSync(src).size)}) -> ${out} (${kb(statSync(out).size)})`);
}
